// Backend snake_case JSON -> UI camelCase. Pure functions, no I/O.
import { displayName } from '../utils/modelProfiles'
import { ROLES } from '../utils/roles'

const clamp01 = (value) => {
  const n = Number(value)
  if (!Number.isFinite(n)) return 0
  return Math.min(Math.max(n, 0), 1)
}

const numberOrNull = (value) => (Number.isFinite(Number(value)) && value !== null && value !== undefined ? Number(value) : null)

export function toPrediction(raw) {
  const model = raw.model
    ? { id: raw.model.id, name: displayName(raw.model.name ?? 'Unknown model'), version: raw.model.version ?? '' }
    : { id: raw.model_id ?? null, name: 'Unknown model', version: '' }

  return {
    predictionId: raw.prediction_id,
    label: raw.label,
    toxicityScore: clamp01(raw.toxicity_score),
    severity: raw.severity,
    categories: raw.categories ? { ...raw.categories } : null,
    model,
    processingMs: numberOrNull(raw.processing_ms),
    createdAt: raw.created_at ?? null,
  }
}

export function toHistoryItem(raw) {
  return {
    ...toPrediction(raw),
    text: raw.text ?? '',
    language: raw.language ?? null,
    source: raw.source ?? 'text',
    fileName: raw.file_name ?? null,
  }
}

export function toHistoryPage(raw) {
  const pageSize = raw.page_size || 10
  const total = raw.total ?? 0
  return {
    items: (raw.items ?? []).map(toHistoryItem),
    page: raw.page ?? 1,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  }
}

export function toDocumentResult(raw) {
  return {
    documentId: raw.document_id,
    fileName: raw.file_name,
    fileType: raw.file_type,
    extractedText: raw.extracted_text ?? '',
    overall: toPrediction(raw.overall),
    segments: (raw.segments ?? []).map((segment) => ({
      index: segment.index,
      text: segment.text,
      prediction: toPrediction(segment.prediction),
    })),
  }
}

export function toReport(raw) {
  return {
    id: raw.id,
    type: raw.type ?? raw.report_type,
    generatedBy: raw.generated_by ?? null,
    createdAt: raw.created_at ?? null,
    from: raw.from ?? null,
    to: raw.to ?? null,
    findings: raw.findings ?? [],
    content: raw.content ?? '',
  }
}

export function toModelInfo(raw) {
  return {
    id: raw.id,
    name: displayName(raw.name),
    version: raw.version ?? '',
    type: raw.type ?? '',
    isDefault: Boolean(raw.is_default),
  }
}

export function toModelMetrics(raw) {
  const confusion = raw.confusion ?? {}
  return {
    modelId: raw.model_id,
    accuracy: raw.accuracy,
    precision: raw.precision,
    recall: raw.recall,
    f1: raw.f1,
    perLabel: { ...(raw.per_label ?? {}) },
    ...(raw.by_language ? { byLanguage: { ...raw.by_language } } : {}),
    confusion: { tp: confusion.tp ?? 0, fp: confusion.fp ?? 0, tn: confusion.tn ?? 0, fn: confusion.fn ?? 0 },
  }
}

const ONLINE_STATUSES = ['ok', 'healthy', 'online', 'up']

export function toHealth(raw) {
  return {
    status: raw.status,
    online: ONLINE_STATUSES.includes(String(raw.status).toLowerCase()),
    modelLoaded: Boolean(raw.model_loaded),
    modelName: displayName(raw.model_name ?? null),
    version: raw.version ?? '',
  }
}

export function toDatasetSummary(raw) {
  return {
    name: raw.name,
    rows: raw.rows,
    cleanRows: raw.clean_rows,
    labelCounts: { ...(raw.label_counts ?? {}) },
  }
}

// Backends often send "admin"; match the three known roles case-insensitively. Unknown roles stay as sent so validation rejects them.
export function normalizeRole(role) {
  const wanted = String(role ?? '').trim().toLowerCase()
  return ROLES.find((known) => known.toLowerCase() === wanted) ?? role
}

export function toSession(raw) {
  const user = raw?.user ?? {}
  return {
    token: raw?.access_token ?? raw?.token,
    refreshToken: raw?.refresh_token,
    refreshExpiresAt: raw?.refresh_expires_in ? Date.now() + raw.refresh_expires_in * 1000 : undefined,
    user: { id: user.id, name: user.name, email: user.email, role: normalizeRole(user.role) },
  }
}
