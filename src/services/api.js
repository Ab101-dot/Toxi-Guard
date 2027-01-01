import * as mock from './mockApi'
import {
  toDatasetSummary,
  toDocumentResult,
  toHealth,
  toHistoryItem,
  toHistoryPage,
  toModelInfo,
  toModelMetrics,
  toPrediction,
  toReport,
  toSession,
} from './adapters'
import { getApiBaseUrl, request, requestBlob, upload } from './apiClient'
import { ApiError, DEFAULT_MESSAGES } from './errors'
import { isMockMode } from './mode'
import { clearSession } from './session'

export { getApiBaseUrl, isMockMode }

export const UNAUTHORIZED_EVENT = 'toxiguard:unauthorized'

const OFFLINE_KEY = 'toxiguard-mock-offline'

export function setMockOffline(value) {
  try {
    if (value) globalThis.localStorage?.setItem(OFFLINE_KEY, 'true')
    else globalThis.localStorage?.removeItem(OFFLINE_KEY)
  } catch {
    // Without storage the toggle simply does not persist.
  }
}

export function isMockOffline() {
  try {
    return globalThis.localStorage?.getItem(OFFLINE_KEY) === 'true'
  } catch {
    return false
  }
}

// The switch is a demo aid, not a preference: start every page load online so a stale switch
// never leaves roles without Settings access stuck on error screens. Signing out clears it too.
setMockOffline(false)

// In mock mode, the "simulate offline" switch makes every call except login fail like a dead network.
function viaMock(fn) {
  if (isMockOffline()) {
    return Promise.reject(new ApiError({ code: 'NETWORK', message: DEFAULT_MESSAGES.NETWORK }))
  }
  return fn()
}

// Live calls: a 401 means the saved token is no longer good, so drop it and tell the app to sign out.
async function live(fn) {
  try {
    return await fn()
  } catch (err) {
    if (err instanceof ApiError && err.code === 'UNAUTHORIZED') {
      clearSession()
      if (typeof window !== 'undefined') window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    }
    throw err
  }
}

export async function login(email, password) {
  if (isMockMode()) return mock.mockLogin(email, password)
  try {
    return toSession(await request('/auth/login', { method: 'POST', body: { email, password } }))
  } catch (err) {
    // A rejected sign-in is not an expired session: say "Invalid credentials" unless the server explained itself.
    if (err instanceof ApiError && err.code === 'UNAUTHORIZED' && err.message === DEFAULT_MESSAGES.UNAUTHORIZED) {
      throw new ApiError({ status: err.status, code: 'UNAUTHORIZED', message: 'Invalid credentials' })
    }
    throw err
  }
}

export async function signup(name, email, password) {
  if (isMockMode()) return mock.mockSignup(name, email, password)
  return toSession(await request('/auth/signup', { method: 'POST', body: { name, email, password } }))
}

/** Tells the server to cancel the refresh token. Signing out on this device does not wait for it. */
export async function logout(refreshToken) {
  if (isMockMode() || !refreshToken) return
  try {
    await request('/auth/logout', { method: 'POST', body: { refresh_token: refreshToken } })
  } catch {
    // The server is unreachable; the refresh token then runs out by itself.
  }
}

export async function getHealth() {
  if (isMockMode()) return viaMock(() => mock.mockGetHealth())
  return live(async () => toHealth(await request('/health')))
}

/** The backend's own health route (health.py): {status, message}. */
export async function getServerHealth() {
  if (isMockMode()) {
    return viaMock(async () => {
      await mock.mockGetHealth()
      return { status: 'healthy', message: 'Sample data is running.' }
    })
  }
  return live(() => request('/api/health'))
}

export async function getModels() {
  if (isMockMode()) return viaMock(() => mock.mockGetModels())
  return live(async () => (await request('/models')).map(toModelInfo))
}

export async function predictText({ text, language, modelId, signal }) {
  if (isMockMode()) return viaMock(() => mock.mockPredictText({ text, language, modelId, signal }))
  return live(async () => {
    const raw = await request('/predict', { method: 'POST', body: { text, language, model_id: modelId }, signal })
    return toPrediction(raw)
  })
}

export async function analyzeDocument({ file, language, modelId, onProgress, signal }) {
  if (isMockMode()) return viaMock(() => mock.mockAnalyzeDocument({ file, language, modelId, onProgress, signal }))
  const form = new FormData()
  form.append('file', file)
  if (language) form.append('language', language)
  if (modelId) form.append('model_id', modelId)
  return live(async () => toDocumentResult(await upload('/predict/document', form, { onProgress, signal })))
}

export async function getPredictionHistory({ page = 1, pageSize = 10, label, severity, source, q, from, to, signal } = {}) {
  if (isMockMode()) {
    return viaMock(() => mock.mockGetPredictionHistory({ page, pageSize, label, severity, source, q, from, to, signal }))
  }
  return live(async () => {
    const raw = await request('/predictions', {
      query: { page, page_size: pageSize, label, severity, source, q, from, to },
      signal,
    })
    return toHistoryPage(raw)
  })
}

export async function getPrediction(id) {
  if (isMockMode()) return viaMock(() => mock.mockGetPrediction(id))
  return live(async () => toHistoryItem(await request(`/predictions/${encodeURIComponent(id)}`)))
}

export async function generateReport({ type, from, to }) {
  if (isMockMode()) return viaMock(() => mock.mockGenerateReport({ type, from, to }))
  return live(async () => toReport(await request('/reports', { method: 'POST', body: { report_type: type, from, to } })))
}

export async function listReports() {
  if (isMockMode()) return viaMock(() => mock.mockListReports())
  return live(async () => (await request('/reports')).map(toReport))
}

export async function downloadReport(id, format = 'csv') {
  if (isMockMode()) return viaMock(() => mock.mockDownloadReport(id, format))
  return live(() => requestBlob(`/reports/${encodeURIComponent(id)}/download`, { query: { format } }))
}

export async function getModelMetrics() {
  if (isMockMode()) return viaMock(() => mock.mockGetModelMetrics())
  return live(async () => (await request('/models/metrics')).map(toModelMetrics))
}

export async function getDatasetSummary() {
  if (isMockMode()) return viaMock(() => mock.mockGetDatasetSummary())
  return live(async () => toDatasetSummary(await request('/datasets/summary')))
}

export async function updateUserRole(userId, role) {
  if (isMockMode()) return viaMock(() => mock.mockUpdateUserRole(userId, role))
  return live(async () => {
    const raw = await request(`/users/${encodeURIComponent(userId)}`, { method: 'PATCH', body: { role } })
    return { id: raw.id, role: raw.role }
  })
}

export async function updateAlertStatus(alertId, status = 'Resolved') {
  if (isMockMode()) return viaMock(() => mock.mockUpdateAlertStatus(alertId, status))
  return live(async () => {
    const raw = await request(`/alerts/${encodeURIComponent(alertId)}`, { method: 'PATCH', body: { status } })
    return { id: raw?.id ?? alertId, status: raw?.status ?? status }
  })
}
