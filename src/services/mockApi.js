import { defaultSettings, initialComments, initialReports } from '../data/mockData'
import { analyzeCommentText, hasTerm } from '../utils/analysis'
import { CATEGORY_LABELS } from '../utils/categories'
import { formatDateTime } from '../utils/format'
import { ROLES } from '../utils/roles'
import { fileSourceType, validateCommentText, validateUploadFile } from '../utils/validation'
import { ApiError, DEFAULT_MESSAGES } from './errors'
import { loadSession, loadSettings } from './session'

// ---------------------------------------------------------------------------
// Backend-shaped mock API. Same return shapes as services/adapters.js output.
// Never touches localStorage or the offline flag (that lives in api.js).
// ---------------------------------------------------------------------------

let delayOverride = null

export function setMockDelay(ms) {
  delayOverride = ms
}

function latency(signal) {
  const ms = delayOverride ?? 150 + Math.round(Math.random() * 750)
  return sleep(ms, signal)
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }
    const onAbort = () => {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

const MODELS = [
  { id: 'svm-tfidf', name: 'SVM (TF-IDF)', version: '1.0.0', type: 'scikit-learn', isDefault: true },
  { id: 'lstm', name: 'LSTM', version: '0.9.0', type: 'keras', isDefault: false },
  { id: 'bert', name: 'BERT', version: '0.9.0', type: 'transformers', isDefault: false },
  { id: 'roberta', name: 'RoBERTa', version: '0.9.0', type: 'transformers', isDefault: false },
]

const modelById = (id) => MODELS.find((model) => model.id === id) ?? MODELS[0]
const modelByName = (name) => MODELS.find((model) => model.name === name) ?? MODELS[0]
const modelSummary = ({ id, name, version }) => ({ id, name, version })

const DEMO_USERS = {
  'admin@toxiguard.demo': { id: 'USR-01', name: 'Arslan Ahmed', role: 'Admin' },
  'moderator@toxiguard.demo': { id: 'USR-02', name: 'Bilal Hassan', role: 'Moderator' },
  'user@toxiguard.demo': { id: 'USR-03', name: 'Umar Riaz', role: 'User' },
}

// Whole words and phrases only (see utils/analysis.js): "skills" is not "kill", "diet" is not "die".
const KEYWORDS = {
  insult: ['idiot', 'idiots', 'idiotic', 'stupid', 'jahil', 'bewakoof', 'loser', 'losers', 'moron', 'morons', 'dumb'],
  threat: [
    'kill', 'kills', 'killed', 'killing', 'hurt', 'hurts', 'destroy', 'destroys', 'maar dunga', 'maar dalunga',
    'maar do', 'maar dena', 'jaan se', 'jan se', 'qatal',
  ],
  obscene: ['damn', 'crap'],
}
const HATE_WORDS = ['hate', 'hates', 'hated', 'hating', 'hateful']
const GROUP_WORDS = [
  'muslim', 'muslims', 'christian', 'christians', 'hindu', 'hindus', 'jew', 'jews', 'women', 'immigrant',
  'immigrants', 'refugee', 'refugees', 'gay', 'race', 'religion',
]

const round2 = (value) => Math.round(value * 100) / 100

function categoriesFor(text, score, severity) {
  const raised = (hit, ratio) => round2(Math.min(score, hit ? score * ratio : score * 0.1))
  return {
    toxic: score,
    severe_toxic: round2(Math.min(score, severity === 'High' ? score * 0.6 : score * 0.08)),
    obscene: raised(hasTerm(text, KEYWORDS.obscene), 0.7),
    threat: raised(hasTerm(text, KEYWORDS.threat), 0.85),
    insult: raised(hasTerm(text, KEYWORDS.insult), 0.8),
    identity_hate: raised(hasTerm(text, HATE_WORDS) && hasTerm(text, GROUP_WORDS), 0.75),
  }
}

function hashOf(text) {
  let hash = 0
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) >>> 0
  return hash
}

// Seed strings are local wall-clock times ("YYYY-MM-DD HH:mm"), so parse them without a zone.
const localStampToIso = (stamp) => new Date(stamp.replace(' ', 'T')).toISOString()

// Date filters compare calendar days in the viewer's own time zone, matching the dates the pages show.
function localDay(iso) {
  const date = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const processingFor = (text) => 120 + (hashOf(text) % 281)

// New ids continue from the highest seed number, so they are short and never collide with seed ids.
const idNumber = (id) => Number(String(id).replace(/^\D+-/, '')) || 0
const sequences = {
  PRD: Math.max(1000, ...initialComments.map((comment) => idNumber(comment.predictionId))),
  DOC: 1000,
}
const nextId = (prefix) => `${prefix}-${String((sequences[prefix] += 1)).padStart(4, '0')}`

// A toxic score is High, Medium or Low according to the thresholds saved in Settings.
function severityFor(analysis) {
  if (analysis.label !== 'Toxic') return analysis.severity
  const { highSeverityThreshold, mediumSeverityThreshold } = loadSettings(defaultSettings)
  if (analysis.toxicityScore >= highSeverityThreshold / 100) return 'High'
  return analysis.toxicityScore >= mediumSeverityThreshold / 100 ? 'Medium' : 'Low'
}

function buildPrediction(text, model, predictionId = nextId('PRD'), createdAt = new Date().toISOString()) {
  const analysis = analyzeCommentText(text, { modelId: model.id })
  const severity = severityFor(analysis)
  return {
    predictionId,
    label: analysis.label,
    toxicityScore: analysis.toxicityScore,
    severity,
    categories: categoriesFor(text, analysis.toxicityScore, severity),
    model: modelSummary(model),
    processingMs: processingFor(text),
    createdAt,
  }
}

// Seed items keep each comment's own label, score, severity and timestamp so every page agrees;
// only the category breakdown is derived.
const historyStore = initialComments
  .map((comment) => ({
    predictionId: comment.predictionId,
    label: comment.label,
    toxicityScore: comment.toxicityScore,
    severity: comment.severity,
    categories: categoriesFor(comment.content, comment.toxicityScore, comment.severity),
    model: modelSummary(modelByName(comment.model)),
    processingMs: processingFor(comment.content),
    createdAt: localStampToIso(comment.createdAt),
    text: comment.content,
    language: comment.language,
    source: 'text',
    fileName: null,
  }))
  .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

export async function mockLogin(email, password) {
  await latency()
  const account = DEMO_USERS[String(email ?? '').trim().toLowerCase()]
  if (!account || password !== 'password') {
    throw new ApiError({ status: 401, code: 'UNAUTHORIZED', message: 'Invalid credentials' })
  }
  return {
    token: `mock-token-${account.id}`,
    user: { id: account.id, name: account.name, email: String(email).trim().toLowerCase(), role: account.role },
  }
}

export async function mockGetHealth() {
  await latency()
  const model = MODELS[0]
  return { status: 'ok', online: true, modelLoaded: true, modelName: model.name, version: model.version }
}

export async function mockGetModels() {
  await latency()
  return MODELS.map((model) => ({ ...model }))
}

export async function mockPredictText({ text, language, modelId, signal } = {}) {
  await latency(signal)
  const problem = validateCommentText(text)
  if (problem) {
    throw new ApiError({ status: 422, code: 'VALIDATION', message: DEFAULT_MESSAGES.VALIDATION, fieldErrors: { text: problem } })
  }
  const prediction = buildPrediction(text.trim(), modelById(modelId))
  historyStore.unshift({ ...prediction, text: text.trim(), language: language ?? 'English', source: 'text', fileName: null })
  return prediction
}

const DOCUMENT_SENTENCES = [
  'Thank you all for joining the quarterly review meeting today.',
  'The updated moderation policy takes effect from next Monday.',
  'You are a stupid person and I hate everything you write.',
  'Please send your feedback to the team before Friday.',
]

export async function mockAnalyzeDocument({ file, language, modelId, onProgress, signal } = {}) {
  const problem = file ? validateUploadFile(file) : 'Only PDF, DOCX and JPEG files are supported.'
  if (problem) {
    const code = problem.includes('10 MB') ? 'FILE_TOO_LARGE' : problem.includes('empty') ? 'VALIDATION' : 'UNSUPPORTED_FILE'
    const status = { FILE_TOO_LARGE: 413, VALIDATION: 422, UNSUPPORTED_FILE: 415 }[code]
    throw new ApiError({ status, code, message: problem })
  }

  const steps = delayOverride === 0 ? 1 : 10
  for (let step = 1; step <= steps; step += 1) {
    await sleep(delayOverride === 0 ? 0 : 120, signal)
    onProgress?.(Math.round((step / steps) * 100))
  }

  const model = modelById(modelId)
  const fileType = fileSourceType(file.name)
  const prefix = fileType === 'jpeg' ? `OCR text from ${file.name}` : `Text extracted from ${file.name}`
  const predictionId = nextId('PRD')
  const segments = DOCUMENT_SENTENCES.map((sentence, index) => ({
    index,
    text: sentence,
    prediction: buildPrediction(sentence, model, `${predictionId}-${index + 1}`),
  }))
  const top = segments.reduce((best, segment) =>
    segment.prediction.toxicityScore > best.toxicityScore ? segment.prediction : best,
  segments[0].prediction)
  const overall = { ...top, predictionId }
  const extractedText = `${prefix}\n\n${DOCUMENT_SENTENCES.join(' ')}`

  historyStore.unshift({
    ...overall,
    text: extractedText,
    language: language ?? 'English',
    source: fileType,
    fileName: file.name,
  })

  return { documentId: nextId('DOC'), fileName: file.name, fileType, extractedText, overall, segments }
}

export async function mockGetPredictionHistory(
  { page = 1, pageSize = 10, label, severity, source, q, from, to, signal } = {},
) {
  await latency(signal)
  const needle = q?.trim().toLowerCase()
  const matches = historyStore.filter((item) => {
    if (label && item.label !== label) return false
    if (severity && item.severity !== severity) return false
    if (source && item.source !== source) return false
    const day = localDay(item.createdAt)
    if (from && day < from) return false
    if (to && day > to) return false
    if (needle) {
      const haystack = `${item.text} ${item.predictionId} ${item.fileName ?? ''}`.toLowerCase()
      if (!haystack.includes(needle)) return false
    }
    return true
  })
  const start = (page - 1) * pageSize
  return {
    items: matches.slice(start, start + pageSize).map((item) => ({ ...item })),
    page,
    pageSize,
    total: matches.length,
    totalPages: Math.max(1, Math.ceil(matches.length / pageSize)),
  }
}

export async function mockGetPrediction(id) {
  await latency()
  const item = historyStore.find((entry) => entry.predictionId === id)
  if (!item) throw new ApiError({ status: 404, code: 'NOT_FOUND', message: DEFAULT_MESSAGES.NOT_FOUND })
  return { ...item }
}

const reportStore = initialReports.map((report) => ({
  id: report.id,
  type: report.type,
  generatedBy: report.generatedBy,
  createdAt: localStampToIso(report.createdAt),
  from: null,
  to: null,
  findings: [...report.findings],
  content: report.findings.join('\n'),
}))

const countBy = (items, pick) =>
  items.reduce((acc, item) => ({ ...acc, [pick(item)]: (acc[pick(item)] ?? 0) + 1 }), {})

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`

function buildFindings(items, type) {
  const total = items.length
  const toxic = items.filter((item) => item.label === 'Toxic')
  const high = items.filter((item) => item.severity === 'High')
  const share = total ? Math.round((toxic.length / total) * 100) : 0
  const topCategory = CATEGORY_LABELS.filter(({ key }) => key !== 'toxic')
    .map(({ key, label }) => ({
      label,
      avg: toxic.length ? toxic.reduce((sum, item) => sum + (item.categories?.[key] ?? 0), 0) / toxic.length : 0,
    }))
    .sort((a, b) => b.avg - a.avg)[0]
  const modelUse = countBy(items, (item) => item.model.name)
  const [topModel] = Object.entries(modelUse).sort((a, b) => b[1] - a[1])[0] ?? [MODELS[0].name]

  const findings = [
    `${plural(total, 'comment was', 'comments were')} analyzed in this period.`,
    `${plural(toxic.length, 'comment', 'comments')} (${share}%) ${toxic.length === 1 ? 'was' : 'were'} classified as toxic.`,
    `${plural(high.length, 'comment was', 'comments were')} high severity and ${high.length === 1 ? 'needs' : 'need'} escalation.`,
  ]

  if (type === 'Analytics') {
    // The analytics report looks at how the work was split, not just the totals.
    const languages = countBy(items, (item) => item.language || 'English')
    const languageLine = Object.entries(languages)
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => `${name} ${total ? Math.round((count / total) * 100) : 0}%`)
      .join(', ')
    const sources = countBy(items, (item) => (item.source === 'text' ? 'text' : 'document'))
    const modelLine = Object.entries(modelUse)
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => `${name} (${count})`)
      .join(', ')
    const scores = toxic.map((item) => item.toxicityScore)
    const average = scores.length ? Math.round((scores.reduce((sum, value) => sum + value, 0) / scores.length) * 100) : 0
    if (total) {
      findings.push(`Language mix: ${languageLine}.`)
      findings.push(`Predictions per model: ${modelLine}.`)
      findings.push(`Input type: ${sources.text ?? 0} text, ${sources.document ?? 0} document.`)
    }
    if (toxic.length) findings.push(`Toxic comments averaged a ${average}% toxicity score; ${topCategory.label} was the strongest secondary category.`)
    return findings
  }

  if (toxic.length) findings.push(`${topCategory.label} was the strongest secondary category; ${topModel} handled most predictions.`)
  return findings
}

export async function mockGenerateReport({ type, from, to } = {}) {
  await latency()
  const reportType = type ?? 'Summary'
  const items = historyStore.filter((item) => {
    const day = localDay(item.createdAt)
    return (!from || day >= from) && (!to || day <= to)
  })
  const findings = buildFindings(items, reportType)
  const nextNumber = Math.max(700, ...reportStore.map((entry) => idNumber(entry.id))) + 1
  const report = {
    id: `RPT-${nextNumber}`,
    type: reportType,
    generatedBy: loadSession()?.user?.name ?? 'ToxiGuard AI',
    createdAt: new Date().toISOString(),
    from: from ?? null,
    to: to ?? null,
    findings,
    content: findings.join('\n'),
  }
  reportStore.unshift(report)
  return { ...report, findings: [...findings] }
}

export async function mockListReports() {
  await latency()
  return reportStore.map((report) => ({ ...report, findings: [...report.findings] }))
}

export async function mockDownloadReport(id) {
  await latency()
  const report = reportStore.find((entry) => entry.id === id)
  if (!report) throw new ApiError({ status: 404, code: 'NOT_FOUND', message: DEFAULT_MESSAGES.NOT_FOUND })
  const quote = (value) => `"${String(value).replaceAll('"', '""')}"`
  const rows = [
    'report_id,type,created_at_local,finding_number,finding',
    ...report.findings.map((finding, i) => [report.id, report.type, formatDateTime(report.createdAt), i + 1, quote(finding)].join(',')),
  ]
  return new Blob([rows.join('\n')], { type: 'text/csv' })
}

// Sample metrics: confusion counts are derived so accuracy, precision and recall hold on a
// 31,915-row test split (20% of 159,571).
const TEST_ROWS = 31915

function confusionFor({ accuracy, precision, recall }) {
  const errorRate = 1 - accuracy
  const positives = Math.round((errorRate * TEST_ROWS) / ((recall * (1 - precision)) / precision + (1 - recall)))
  const tp = Math.round(recall * positives)
  const fp = Math.round((tp * (1 - precision)) / precision)
  const fn = positives - tp
  return { tp, fp, tn: TEST_ROWS - tp - fp - fn, fn }
}

const METRIC_SEEDS = [
  { modelId: 'svm-tfidf', accuracy: 0.945, precision: 0.82, recall: 0.71, f1: 0.76,
    perLabel: { toxic: 0.76, severe_toxic: 0.38, obscene: 0.79, threat: 0.31, insult: 0.7, identity_hate: 0.46 } },
  { modelId: 'lstm', accuracy: 0.951, precision: 0.83, recall: 0.74, f1: 0.78,
    perLabel: { toxic: 0.78, severe_toxic: 0.41, obscene: 0.81, threat: 0.36, insult: 0.72, identity_hate: 0.5 } },
  { modelId: 'bert', accuracy: 0.962, precision: 0.86, recall: 0.8, f1: 0.83,
    perLabel: { toxic: 0.83, severe_toxic: 0.47, obscene: 0.85, threat: 0.44, insult: 0.78, identity_hate: 0.58 } },
  { modelId: 'roberta', accuracy: 0.965, precision: 0.87, recall: 0.81, f1: 0.84,
    perLabel: { toxic: 0.84, severe_toxic: 0.49, obscene: 0.86, threat: 0.47, insult: 0.8, identity_hate: 0.61 } },
]

export async function mockGetModelMetrics() {
  await latency()
  return METRIC_SEEDS.map((seed) => ({ ...seed, perLabel: { ...seed.perLabel }, confusion: confusionFor(seed) }))
}

export async function mockGetDatasetSummary() {
  await latency()
  return {
    name: 'Jigsaw Toxic Comment (train_data.csv)',
    rows: 159571,
    cleanRows: 143346,
    labelCounts: { toxic: 15294, severe_toxic: 1595, obscene: 8449, threat: 478, insult: 7877, identity_hate: 1405 },
  }
}

export async function mockUpdateAlertStatus(alertId, status = 'Resolved') {
  await latency()
  return { id: alertId, status }
}

export async function mockUpdateUserRole(userId, role) {
  await latency()
  if (!ROLES.includes(role)) {
    throw new ApiError({ status: 422, code: 'VALIDATION', message: DEFAULT_MESSAGES.VALIDATION, fieldErrors: { role: 'Choose a valid role.' } })
  }
  return { id: userId, role }
}

export async function mockSignup(name, email) {
  return { token: 'mock-signup', user: { id: 'USR-NEW', name: name.trim(), email: email.trim(), role: 'User' } }
}
