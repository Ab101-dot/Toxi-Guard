import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockGenerateReport, mockGetPredictionHistory, mockLogin, setMockDelay } from '../mockApi'
import { initialAlerts, initialComments, initialLogs } from '../../data/mockData'
import { formatDateTime } from '../../utils/format'

setMockDelay(0)

describe('mock login', () => {
  it('rejects a wrong password with Invalid credentials', async () => {
    await expect(mockLogin('admin@toxiguard.demo', 'nope')).rejects.toMatchObject({ code: 'UNAUTHORIZED', message: 'Invalid credentials' })
  })
  it('returns a session with the role', async () => {
    const s = await mockLogin('user@toxiguard.demo', 'password')
    expect(s.user.role).toBe('User')
    expect(s.token).toMatch(/^mock-token-/)
  })
})

describe('mock history', () => {
  it('returns an empty page past the end with the real total', async () => {
    const first = await mockGetPredictionHistory({ page: 1, pageSize: 5 })
    const far = await mockGetPredictionHistory({ page: 999, pageSize: 5 })
    expect(far.items).toEqual([])
    expect(far.total).toBe(first.total)
  })
  it('filters by label', async () => {
    const page = await mockGetPredictionHistory({ page: 1, pageSize: 50, label: 'Toxic' })
    expect(page.items.every((i) => i.label === 'Toxic')).toBe(true)
  })
})

describe('mock predictions', () => {
  it('returns category scores in [0, 1] with toxic equal to the score', async () => {
    const { mockPredictText } = await import('../mockApi')
    const p = await mockPredictText({ text: 'You are an idiot and I hate this', language: 'English', modelId: 'bert' })
    expect(p.model.id).toBe('bert')
    expect(p.categories.toxic).toBe(p.toxicityScore)
    for (const v of Object.values(p.categories)) {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(p.categories.toxic)
    }
    expect(p.categories.insult).toBeGreaterThan(0.3)
  })
  it('rejects too-short text with a field error and adds accepted text to history', async () => {
    const { mockPredictText } = await import('../mockApi')
    await expect(mockPredictText({ text: 'hi' })).rejects.toMatchObject({ code: 'VALIDATION', fieldErrors: { text: expect.any(String) } })
    const created = await mockPredictText({ text: 'Have a lovely day everyone' })
    const page = await mockGetPredictionHistory({ q: created.predictionId })
    expect(page.items[0].predictionId).toBe(created.predictionId)
  })
})

describe('mock severity follows saved settings', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('rates a toxic score High once the saved High threshold is at or below it', async () => {
    const { mockPredictText } = await import('../mockApi')
    const text = 'you are stupid'
    const normal = await mockPredictText({ text })
    expect(normal.severity).toBe('Medium')

    const saved = JSON.stringify({ highSeverityThreshold: 70, mediumSeverityThreshold: 50 })
    vi.stubGlobal('localStorage', { getItem: () => saved, setItem: () => {}, removeItem: () => {} })
    const lowered = await mockPredictText({ text })
    expect(lowered.toxicityScore).toBe(normal.toxicityScore)
    expect(lowered.severity).toBe('High')
  })
})

describe('mock documents and metrics', () => {
  it('analyzes a document into 4 segments with the toxic one as overall', async () => {
    const { mockAnalyzeDocument } = await import('../mockApi')
    const seen = []
    const doc = await mockAnalyzeDocument({ file: { name: 'scan.JPG', size: 1000 }, onProgress: (n) => seen.push(n) })
    expect(doc.fileType).toBe('jpeg')
    expect(doc.extractedText.startsWith('OCR text from scan.JPG')).toBe(true)
    expect(doc.segments).toHaveLength(4)
    expect(doc.overall.label).toBe('Toxic')
    expect(seen.at(-1)).toBe(100)
  })
  it('keeps sample confusion counts consistent', async () => {
    const { mockGetModelMetrics } = await import('../mockApi')
    for (const m of await mockGetModelMetrics()) {
      const { tp, fp, tn, fn } = m.confusion
      expect(tp + fp + tn + fn).toBe(31915)
      expect((tp + tn) / 31915).toBeCloseTo(m.accuracy, 2)
      expect(tp / (tp + fp)).toBeCloseTo(m.precision, 2)
      expect(tp / (tp + fn)).toBeCloseTo(m.recall, 2)
    }
  })
})

describe('mock history seed', () => {
  it('keeps each seeded comment\'s own score, severity and label', async () => {
    const { initialComments } = await import('../../data/mockData')
    const page = await mockGetPredictionHistory({ page: 1, pageSize: 50, q: 'PRD-' })
    for (const comment of initialComments) {
      const item = page.items.find((i) => i.predictionId === comment.predictionId)
      expect(item).toMatchObject({
        label: comment.label,
        toxicityScore: comment.toxicityScore,
        severity: comment.severity,
        language: comment.language,
        model: { name: comment.model },
      })
      expect(item.categories.toxic).toBe(comment.toxicityScore)
    }
    const cmt1003 = page.items.find((i) => i.predictionId === 'PRD-1003')
    expect(cmt1003.severity).toBe('Medium')
    expect(cmt1003.toxicityScore).toBe(0.83)
  })
})

describe('mock seed dates', () => {
  const pad = (n) => String(n).padStart(2, '0')
  const day = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

  it('are recent, in the local display format, and never in the future', () => {
    const stamps = [...initialComments, ...initialAlerts].map((row) => row.createdAt).concat(initialLogs.map((log) => log.timestamp))
    for (const stamp of stamps) {
      expect(stamp).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/)
      const age = Date.now() - new Date(stamp.replace(' ', 'T')).getTime()
      expect(age).toBeGreaterThanOrEqual(-60 * 1000)
      expect(age).toBeLessThan(7 * 24 * 3600 * 1000)
    }
  })

  it('show the same time in History as in the Queue', async () => {
    const { items } = await mockGetPredictionHistory({ page: 1, pageSize: 50 })
    for (const comment of initialComments) {
      const item = items.find((entry) => entry.predictionId === comment.predictionId)
      expect(formatDateTime(item.createdAt)).toBe(comment.createdAt)
    }
  })

  it('give the default last-7-days report real findings', async () => {
    const to = new Date()
    const from = new Date()
    from.setDate(from.getDate() - 6)
    const report = await mockGenerateReport({ type: 'Summary', from: day(from), to: day(to) })
    expect(report.findings[0]).not.toMatch(/^0 comments/)
  })
})

describe('mock category scores', () => {
  it('does not raise the threat or insult categories for look-alike words', async () => {
    const { mockPredictText } = await import('../mockApi')
    const p = await mockPredictText({ text: 'Great skills and a healthy diet plan, whatever you pick', modelId: 'bert' })
    expect(p.label).toBe('Non-Toxic')
    expect(p.categories.threat).toBeLessThan(0.1)
    expect(p.categories.insult).toBeLessThan(0.1)
    expect(p.categories.identity_hate).toBeLessThan(0.1)
  })
  it('raises the threat category for real threats, including Roman Urdu', async () => {
    const { mockPredictText } = await import('../mockApi')
    const english = await mockPredictText({ text: 'I will kill you' })
    const urdu = await mockPredictText({ text: 'Main tumhe maar dunga', language: 'Roman Urdu' })
    expect(english.categories.threat).toBeGreaterThan(0.5)
    expect(urdu.severity).toBe('High')
    expect(urdu.categories.threat).toBeGreaterThan(0.5)
  })
  it('needs a hate word and a group word together for identity hate', async () => {
    const { mockPredictText } = await import('../mockApi')
    const both = await mockPredictText({ text: 'I hate all immigrants' })
    const hateOnly = await mockPredictText({ text: 'I hate Mondays' })
    expect(both.categories.identity_hate).toBeGreaterThan(0.3)
    expect(hateOnly.categories.identity_hate).toBeLessThan(0.2)
  })
})

describe('mock ids', () => {
  it('uses short sequential prediction ids that continue after the seed ids', async () => {
    const { mockPredictText } = await import('../mockApi')
    const first = await mockPredictText({ text: 'Have a lovely day everyone' })
    const second = await mockPredictText({ text: 'Thanks for the quick reply' })
    expect(first.predictionId).toMatch(/^PRD-\d{4}$/)
    const n = (id) => Number(id.slice(4))
    expect(n(first.predictionId)).toBeGreaterThan(Math.max(...initialComments.map((c) => n(c.predictionId))))
    expect(n(second.predictionId)).toBe(n(first.predictionId) + 1)
  })
  it('gives every seed comment a distinct prediction id that History knows', async () => {
    const ids = initialComments.map((comment) => comment.predictionId)
    expect(new Set(ids).size).toBe(ids.length)
    const page = await mockGetPredictionHistory({ page: 1, pageSize: 50 })
    for (const id of ids) expect(page.items.some((item) => item.predictionId === id)).toBe(true)
  })
  it('points every seed alert at a seed comment and its prediction', () => {
    for (const alert of initialAlerts) {
      const comment = initialComments.find((entry) => entry.id === alert.commentId)
      expect(comment).toBeDefined()
      expect(comment.predictionId).toBe(alert.predictionId)
    }
  })
})

describe('mock reports', () => {
  it('numbers reports after the highest existing id and varies content by type', async () => {
    const now = new Date()
    const pad = (n) => String(n).padStart(2, '0')
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
    const from = new Date(now)
    from.setDate(from.getDate() - 6)
    const start = `${from.getFullYear()}-${pad(from.getMonth() + 1)}-${pad(from.getDate())}`
    const summary = await mockGenerateReport({ type: 'Summary', from: start, to: today })
    const analytics = await mockGenerateReport({ type: 'Analytics', from: start, to: today })
    expect(summary.id).toMatch(/^RPT-70\d$/)
    expect(Number(analytics.id.slice(4))).toBe(Number(summary.id.slice(4)) + 1)
    expect(analytics.findings).not.toEqual(summary.findings)
    expect(analytics.findings.some((finding) => finding.startsWith('Language mix'))).toBe(true)
  })
})

describe('seed users', () => {
  it('match the demo logins', async () => {
    const { initialUsers } = await import('../../data/mockData')
    for (const [email, role] of [
      ['admin@toxiguard.demo', 'Admin'],
      ['moderator@toxiguard.demo', 'Moderator'],
      ['user@toxiguard.demo', 'User'],
    ]) {
      const session = await mockLogin(email, 'password')
      const row = initialUsers.find((user) => user.id === session.user.id)
      expect(row).toMatchObject({ email, role, name: session.user.name })
    }
  })
  it('have distinct ids and emails, and cover every comment author', async () => {
    const { initialUsers } = await import('../../data/mockData')
    expect(new Set(initialUsers.map((user) => user.id)).size).toBe(initialUsers.length)
    expect(new Set(initialUsers.map((user) => user.email)).size).toBe(initialUsers.length)
    for (const comment of initialComments) expect(initialUsers.some((user) => user.id === comment.userId)).toBe(true)
  })
})
