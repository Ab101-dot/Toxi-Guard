# Backend-Ready UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the ToxiGuard React UI ready for the FastAPI backend (prediction, health, validation, history, document uploads, reports, errors, roles, model metrics), then polish it.

**Architecture:** Pages call only `src/services/api.js`, which routes each call to the real backend (`apiClient.js` + `adapters.js`) or to `mockApi.js`, chosen by `VITE_USE_MOCK`. Both paths return the same camelCase shapes. Shared UI pieces (result card, drawer, error/skeleton states) are built once in Task 1.

**Tech Stack:** React 19, React Router 7, Vite 8, Tailwind CSS 4, lucide-react, recharts, Vitest (new, dev only).

**Spec:** `docs/superpowers/specs/2026-10-31-backend-ready-ui-design.md` — read it before starting any task.

## Global Constraints

- Frontend only. Do not add a backend, Docker files or a database.
- Pages import data functions only from `src/services/api.js`, never from `mockApi.js` or `apiClient.js`.
- No new runtime dependencies. Dev dependency allowed: `vitest` only.
- Follow existing styling: Tailwind utilities plus the classes in `src/index.css` (`premium-panel`, `primary-button`, `secondary-button`, `ghost-button`, `field-control`). Icons from `lucide-react`.
- Existing badge components (`LabelBadge`, `SeverityBadge`, `StatusBadge`, `PageHeader`, `EmptyState`, `LoadingState`, `DataTable`, `FilterBar`) in `src/components/ui.jsx` are reused, not duplicated.
- Copy is plain language. Error text comes from `friendlyMessage()`.
- Text limits: 3–5000 characters after trim. Upload: `.pdf`, `.docx`, `.jpg`, `.jpeg`; max 10 MB.
- Roles: `Admin`, `Moderator`, `User` (exact strings).
- Category keys are the dataset's snake_case names: `toxic`, `severe_toxic`, `obscene`, `threat`, `insult`, `identity_hate`.
- Parallel agents share one working tree: **do not run `git commit`, `git add`, `git stash` or `git checkout`**. Touch only the files your task lists. The coordinator commits.
- Lint only your own files: `npx eslint <your files>`. `npm run build` must pass at the end of every task.

## Review Focus

1. Double submit (Enter + click, or two fast clicks) on Analyze → exactly one request; button disabled while pending. Owner: Task 2.
2. Leaving a page while a request is in flight → no React warnings, no stale result shown later. Owner: Task 1 (`useAsync` ignores late results) and Tasks 2–4.
3. History filter that matches nothing, or a page number past the end → empty state, and page resets to 1 when any filter changes. Owner: Task 3 (mock pagination test in Task 1).
4. Wrong file: 0-byte, 11 MB, `.png`, `.DOCX` uppercase → clear message, no upload started; uppercase `.DOCX` is accepted. Owner: Task 1 tests.
5. Old or corrupt saved session (`toxiguard-user` from the previous version, or invalid JSON) → app treats the user as signed out instead of crashing. Owner: Task 1 tests (`session.js`).

---

## Wave plan

- **Wave 1:** Task 1 alone.
- **Wave 2 (parallel):** Tasks 2, 3, 4, 5. Their file lists do not overlap.
- **Wave 3:** Task 6 (polish) alone.
- **Wave 4:** Coordinator verification and commit.

---

### Task 1: Service layer, shared components, test setup

**Files:**
- Modify: `package.json` (add `"test": "vitest run"` script, `vitest` dev dependency)
- Create: `.env.example`
- Create: `src/services/errors.js`
- Create: `src/services/adapters.js`
- Create: `src/services/session.js`
- Create: `src/services/apiClient.js`
- Create: `src/services/api.js`
- Modify: `src/services/mockApi.js` (keep every existing export working; add new ones)
- Create: `src/utils/validation.js`
- Create: `src/utils/categories.js`
- Create: `src/utils/roles.js`
- Create: `src/hooks/useAsync.js`
- Create: `src/components/feedback.jsx`
- Create: `src/components/Drawer.jsx`
- Create: `src/components/PredictionResult.jsx`
- Create (stubs, replaced in Tasks 3/4): `src/pages/HistoryPage.jsx`, `src/pages/ModelsPage.jsx`
- Create: `docs/api-contract.md` (copy the contract table and shapes from the spec, add one example JSON per endpoint)
- Modify: `README.md` (section "Connecting the backend": env vars, mock mode, demo accounts)
- Test: `src/services/__tests__/errors.test.js`, `adapters.test.js`, `session.test.js`, `mockApi.test.js`; `src/utils/__tests__/validation.test.js`, `roles.test.js`

**Interfaces — Produces (exact names; later tasks depend on them):**

```js
// errors.js
export class ApiError extends Error {
  constructor({ status = 0, code = 'UNKNOWN', message, fieldErrors = {} })
  // .status .code .message .fieldErrors
}
export const DEFAULT_MESSAGES // { NETWORK, TIMEOUT, BAD_REQUEST, UNAUTHORIZED, FORBIDDEN, NOT_FOUND, FILE_TOO_LARGE, UNSUPPORTED_FILE, VALIDATION, RATE_LIMITED, SERVER, UNKNOWN }
export function codeForStatus(status)            // 400 BAD_REQUEST, 401 UNAUTHORIZED, 403 FORBIDDEN, 404 NOT_FOUND, 413 FILE_TOO_LARGE, 415 UNSUPPORTED_FILE, 422 VALIDATION, 429 RATE_LIMITED, >=500 SERVER, else UNKNOWN
export function errorFromBody(status, body)      // body = parsed JSON or null → ApiError
export function errorFromException(err)          // AbortError/TimeoutError → TIMEOUT, TypeError → NETWORK, ApiError passthrough
export function friendlyMessage(error)           // ApiError → error.message; anything else → DEFAULT_MESSAGES.UNKNOWN

// adapters.js  (input = backend snake_case JSON; output = UI camelCase)
export function toPrediction(raw)      // { predictionId, label, toxicityScore, severity, categories, model: {id, name, version}, processingMs, createdAt }
export function toHistoryItem(raw)     // { ...toPrediction(raw), text, language, source, fileName }
export function toHistoryPage(raw)     // { items, page, pageSize, total, totalPages }
export function toDocumentResult(raw)  // { documentId, fileName, fileType, extractedText, overall, segments: [{ index, text, prediction }] }
export function toReport(raw)          // { id, type, generatedBy, createdAt, from, to, findings, content }
export function toModelInfo(raw)       // { id, name, version, type, isDefault }
export function toModelMetrics(raw)    // { modelId, accuracy, precision, recall, f1, perLabel, confusion: {tp, fp, tn, fn} }
export function toHealth(raw)          // { status, online, modelLoaded, modelName, version }
export function toDatasetSummary(raw)  // { name, rows, cleanRows, labelCounts }
export function toSession(raw)         // { token, user: { id, name, email, role } }

// session.js  (localStorage key 'toxiguard-session'; legacy key 'toxiguard-user')
export function loadSession()   // → { token, user } | null ; never throws; removes legacy key
export function saveSession(session)
export function clearSession()
export function getSessionToken() // → string | null

// apiClient.js
export function getApiBaseUrl()  // import.meta.env.VITE_API_URL || 'http://localhost:8000', no trailing slash
export async function request(path, { method = 'GET', body, query, signal, timeoutMs = 15000 } = {}) // JSON in/out, throws ApiError
export function upload(path, formData, { onProgress, timeoutMs = 60000, signal } = {})              // XMLHttpRequest, onProgress(0..100), resolves parsed JSON, rejects ApiError
export async function requestBlob(path, { query, signal } = {})                                      // → Blob

// api.js  (the ONLY module pages import for data)
export function isMockMode()                       // import.meta.env.VITE_USE_MOCK !== 'false'
export { getApiBaseUrl }
export function setMockOffline(value)              // persists 'toxiguard-mock-offline' in localStorage
export function isMockOffline()
export async function login(email, password)       // → Session
export async function getHealth()                  // → Health
export async function getModels()                  // → ModelInfo[]
export async function predictText({ text, language, modelId, signal })                 // → Prediction
export async function analyzeDocument({ file, language, modelId, onProgress, signal }) // → DocumentResult
export async function getPredictionHistory({ page = 1, pageSize = 10, label, severity, source, q, from, to, signal } = {}) // → HistoryPage
export async function getPrediction(id)            // → HistoryItem
export async function generateReport({ type, from, to }) // → Report
export async function listReports()                // → Report[]
export async function downloadReport(id, format = 'csv') // → Blob
export async function getModelMetrics()            // → ModelMetrics[]
export async function getDatasetSummary()          // → DatasetSummary
export async function updateUserRole(userId, role) // → { id, role }

// validation.js
export const TEXT_MIN = 3, TEXT_MAX = 5000, MAX_UPLOAD_BYTES = 10 * 1024 * 1024
export const ACCEPTED_EXTENSIONS = ['.pdf', '.docx', '.jpg', '.jpeg']
export function validateCommentText(text) // → null | message
export function validateUploadFile(file)  // → null | message   (file: { name, size })
export function fileSourceType(name)      // → 'pdf' | 'docx' | 'jpeg' | null

// categories.js
export const CATEGORY_LABELS // [{ key: 'toxic', label: 'Toxic' }, { key: 'severe_toxic', label: 'Severe toxic' }, { key: 'obscene', label: 'Obscene' }, { key: 'threat', label: 'Threat' }, { key: 'insult', label: 'Insult' }, { key: 'identity_hate', label: 'Identity hate' }]
export function suggestedAction(prediction) // High → 'Remove the comment and escalate to the security team.' ; Medium → 'Hide the comment until a moderator reviews it.' ; Toxic+Low → 'Warn the user and keep monitoring.' ; Non-Toxic → 'No action needed.'

// roles.js
export const ROLES = ['Admin', 'Moderator', 'User']
export const ROUTE_ROLES // '/dashboard','/analyze','/history' → all ; '/comments','/alerts','/reports','/logs','/settings' → Admin, Moderator ; '/users','/models' → Admin
export function canAccess(role, path) // unknown path → true ; unknown role → false
export function firstAllowedPath(role) // '/dashboard' for any known role

// useAsync.js
export function useAsync(asyncFn, deps) // → { data, error, loading, reload } ; asyncFn receives { signal }; aborts on unmount/deps change; ignores late results

// feedback.jsx
export function ErrorState({ title = 'Something went wrong', message, onRetry })
export function Skeleton({ className = '' })     // animated placeholder block, aria-hidden
export function FieldError({ id, message })     // renders nothing when !message; role="alert"

// Drawer.jsx
export function Drawer({ open, title, onClose, children }) // right-side panel, backdrop click + Escape close, role="dialog" aria-modal, focus moves into panel, body scroll locked while open

// PredictionResult.jsx
export function PredictionResult({ prediction, compact = false }) // label + severity badges, score, CATEGORY bars, model name + version, processingMs, predictionId, suggestedAction
export function CategoryBars({ categories })                      // renders 'Category scores unavailable' when null
```

**Mock data rules (mockApi.js):**
- Models: `svm-tfidf` "SVM (TF-IDF)" v1.0.0 type scikit-learn **default**; `lstm` "LSTM" v0.9.0 keras; `bert` "BERT" v0.9.0 transformers; `roberta` "RoBERTa" v0.9.0 transformers.
- Login: `admin@toxiguard.demo` → Admin "Arslan Ahmed" (USR-01); `moderator@toxiguard.demo` → Moderator "Bilal Hassan" (USR-02); `user@toxiguard.demo` → User "Umar Riaz" (USR-03). Password must be `password`. Anything else → `new ApiError({ status: 401, code: 'UNAUTHORIZED', message: 'Invalid credentials' })`. Token `mock-token-<id>`.
- `predictText`: reuse `analyzeCommentText(text)` from `src/utils/analysis.js` for label/score/severity. Categories are deterministic, in [0, 1], `toxic` = score, others ≤ toxic: `severe_toxic` high only for severity High; `obscene`/`insult`/`threat`/`identity_hate` raised when the text contains words from small keyword lists (insult: idiot, stupid, jahil, bewakoof, loser; threat: kill, hurt, maar, destroy; obscene: damn, crap; identity_hate: hate + a group word). `processingMs` 120–400. Push a history item with `source: 'text'`.
- `analyzeDocument`: progress callback 0→100 over ~1.2 s; extracted text is a fixed 4-sentence sample (one sentence clearly toxic) prefixed by "Text extracted from <file name>". JPEG says "OCR text from <name>". Each sentence is a segment with its own prediction; `overall` is the highest-scoring segment's prediction. Push one history item per document with its `source` and `fileName`.
- History store: seed from `initialComments` (map `content`→text, model name→model object, source 'text'), newest first. `getPredictionHistory` filters by `label`, `severity`, `source`, case-insensitive `q` on text/predictionId/fileName, `from`/`to` (YYYY-MM-DD, inclusive) and paginates. Page past the end → empty `items`, real `total`.
- Reports: in-memory store seeded from `initialReports`. `generateReport({type, from, to})` builds 3–4 findings from the history store for that range. `downloadReport` returns a `text/csv` Blob of the report's findings.
- Metrics (label as sample in UI): svm accuracy 0.945 precision 0.82 recall 0.71 f1 0.76; lstm 0.951/0.83/0.74/0.78; bert 0.962/0.86/0.80/0.83; roberta 0.965/0.87/0.81/0.84; per-label F1 and confusion counts plausible and internally consistent (tp+fp+tn+fn = 31,915 = 20% of 159,571).
- Dataset summary: name "Jigsaw Toxic Comment (train_data.csv)", rows 159571, cleanRows 143346, labelCounts { toxic: 15294, severe_toxic: 1595, obscene: 8449, threat: 478, insult: 7877, identity_hate: 1405 }.
- Every mock call waits 150–900 ms (`setMockDelay(ms)` overrides; tests use 0). `mockApi.js` never touches `localStorage` or the offline flag. The offline check lives in `api.js`: in mock mode, when `isMockOffline()` is true, every function except `login` rejects with `new ApiError({ code: 'NETWORK', message: DEFAULT_MESSAGES.NETWORK })` before calling the mock.

- [ ] **Step 1: Add Vitest.** `npm install -D vitest`, add `"test": "vitest run"` to scripts. Vitest uses the existing `vite.config.js`; add `test: { environment: 'node' }` there.

- [ ] **Step 2: Write the failing tests** (create these files exactly):

```js
// src/utils/__tests__/validation.test.js
import { describe, expect, it } from 'vitest'
import { fileSourceType, validateCommentText, validateUploadFile, TEXT_MAX } from '../validation'

describe('validateCommentText', () => {
  it('rejects empty and whitespace', () => {
    expect(validateCommentText('')).toBe('Enter a comment to analyze.')
    expect(validateCommentText('   ')).toBe('Enter a comment to analyze.')
  })
  it('rejects text shorter than 3 characters after trim', () => {
    expect(validateCommentText(' hi ')).toBe('Comment must be at least 3 characters.')
  })
  it('rejects text over the max', () => {
    expect(validateCommentText('a'.repeat(TEXT_MAX + 1))).toBe('Comment must be 5,000 characters or fewer.')
  })
  it('accepts valid text, including exactly the max', () => {
    expect(validateCommentText('Tum jahil ho')).toBeNull()
    expect(validateCommentText('a'.repeat(TEXT_MAX))).toBeNull()
  })
})

describe('validateUploadFile', () => {
  const mb = 1024 * 1024
  it('accepts pdf, docx, jpg, jpeg in any case', () => {
    for (const name of ['a.pdf', 'b.DOCX', 'c.jpg', 'd.JPEG']) {
      expect(validateUploadFile({ name, size: mb })).toBeNull()
    }
  })
  it('rejects other types', () => {
    expect(validateUploadFile({ name: 'x.png', size: mb })).toBe('Only PDF, DOCX and JPEG files are supported.')
    expect(validateUploadFile({ name: 'noext', size: mb })).toBe('Only PDF, DOCX and JPEG files are supported.')
  })
  it('rejects empty and oversized files', () => {
    expect(validateUploadFile({ name: 'a.pdf', size: 0 })).toBe('This file is empty.')
    expect(validateUploadFile({ name: 'a.pdf', size: 11 * mb })).toBe('File is larger than 10 MB.')
  })
  it('maps names to source types', () => {
    expect(fileSourceType('scan.JPG')).toBe('jpeg')
    expect(fileSourceType('r.docx')).toBe('docx')
    expect(fileSourceType('r.pdf')).toBe('pdf')
    expect(fileSourceType('r.txt')).toBeNull()
  })
})
```

```js
// src/services/__tests__/errors.test.js
import { describe, expect, it } from 'vitest'
import { ApiError, DEFAULT_MESSAGES, errorFromBody, errorFromException, friendlyMessage } from '../errors'

describe('errorFromBody', () => {
  it('maps FastAPI 422 detail arrays to field errors', () => {
    const err = errorFromBody(422, { detail: [{ loc: ['body', 'text'], msg: 'Text too short', type: 'value_error' }] })
    expect(err).toBeInstanceOf(ApiError)
    expect(err.code).toBe('VALIDATION')
    expect(err.fieldErrors).toEqual({ text: 'Text too short' })
    expect(err.message).toBe(DEFAULT_MESSAGES.VALIDATION)
  })
  it('uses a string detail as the message', () => {
    const err = errorFromBody(401, { detail: 'Invalid credentials' })
    expect(err.code).toBe('UNAUTHORIZED')
    expect(err.message).toBe('Invalid credentials')
  })
  it('falls back to the default message per status', () => {
    expect(errorFromBody(413, null).message).toBe(DEFAULT_MESSAGES.FILE_TOO_LARGE)
    expect(errorFromBody(503, null).code).toBe('SERVER')
  })
})

describe('errorFromException', () => {
  it('maps aborts to TIMEOUT and TypeError to NETWORK', () => {
    expect(errorFromException(new DOMException('x', 'AbortError')).code).toBe('TIMEOUT')
    expect(errorFromException(new TypeError('Failed to fetch')).code).toBe('NETWORK')
  })
  it('passes ApiError through', () => {
    const e = new ApiError({ status: 404, code: 'NOT_FOUND', message: 'gone' })
    expect(errorFromException(e)).toBe(e)
  })
})

describe('friendlyMessage', () => {
  it('never leaks raw errors', () => {
    expect(friendlyMessage(new Error('stack trace'))).toBe(DEFAULT_MESSAGES.UNKNOWN)
    expect(friendlyMessage(new ApiError({ code: 'NETWORK', message: DEFAULT_MESSAGES.NETWORK }))).toBe(DEFAULT_MESSAGES.NETWORK)
  })
})
```

```js
// src/services/__tests__/adapters.test.js
import { describe, expect, it } from 'vitest'
import { toHistoryPage, toPrediction, toSession } from '../adapters'

const raw = {
  prediction_id: 'PRD-1', label: 'Toxic', toxicity_score: 0.91, severity: 'High',
  categories: { toxic: 0.91, severe_toxic: 0.4, obscene: 0.1, threat: 0.05, insult: 0.7, identity_hate: 0.02 },
  model: { id: 'svm-tfidf', name: 'SVM (TF-IDF)', version: '1.0.0' }, processing_ms: 210, created_at: '2026-10-31T10:00:00Z',
}

describe('toPrediction', () => {
  it('maps snake_case to camelCase', () => {
    expect(toPrediction(raw)).toEqual({
      predictionId: 'PRD-1', label: 'Toxic', toxicityScore: 0.91, severity: 'High',
      categories: raw.categories, model: { id: 'svm-tfidf', name: 'SVM (TF-IDF)', version: '1.0.0' },
      processingMs: 210, createdAt: '2026-10-31T10:00:00Z',
    })
  })
  it('clamps scores and tolerates missing optional fields', () => {
    const p = toPrediction({ prediction_id: 'P', label: 'Non-Toxic', toxicity_score: 1.4, severity: 'Low', model_id: 'lstm' })
    expect(p.toxicityScore).toBe(1)
    expect(p.categories).toBeNull()
    expect(p.model).toEqual({ id: 'lstm', name: 'Unknown model', version: '' })
    expect(p.processingMs).toBeNull()
  })
})

describe('toHistoryPage', () => {
  it('computes total pages, minimum 1', () => {
    expect(toHistoryPage({ items: [], page: 1, page_size: 10, total: 0 }).totalPages).toBe(1)
    expect(toHistoryPage({ items: [], page: 2, page_size: 10, total: 21 }).totalPages).toBe(3)
  })
})

describe('toSession', () => {
  it('maps token and user', () => {
    expect(toSession({ token: 't', user: { id: 'U', name: 'N', email: 'e', role: 'Admin' } }))
      .toEqual({ token: 't', user: { id: 'U', name: 'N', email: 'e', role: 'Admin' } })
  })
})
```

```js
// src/services/__tests__/session.test.js
import { beforeEach, describe, expect, it } from 'vitest'
import { clearSession, getSessionToken, loadSession, saveSession } from '../session'

const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
}

describe('session', () => {
  beforeEach(() => store.clear())
  it('round-trips a session', () => {
    saveSession({ token: 't', user: { id: 'U', role: 'Admin' } })
    expect(loadSession()).toEqual({ token: 't', user: { id: 'U', role: 'Admin' } })
    expect(getSessionToken()).toBe('t')
  })
  it('returns null for corrupt JSON instead of throwing', () => {
    store.set('toxiguard-session', '{not json')
    expect(loadSession()).toBeNull()
  })
  it('ignores and removes the legacy key', () => {
    store.set('toxiguard-user', JSON.stringify({ id: 'USR-01' }))
    expect(loadSession()).toBeNull()
    expect(store.has('toxiguard-user')).toBe(false)
  })
  it('rejects sessions without a token or role', () => {
    store.set('toxiguard-session', JSON.stringify({ user: { id: 'U' } }))
    expect(loadSession()).toBeNull()
  })
  it('clears', () => {
    saveSession({ token: 't', user: { id: 'U', role: 'User' } })
    clearSession()
    expect(loadSession()).toBeNull()
  })
})
```

```js
// src/utils/__tests__/roles.test.js
import { describe, expect, it } from 'vitest'
import { canAccess, firstAllowedPath } from '../roles'

describe('canAccess', () => {
  it('gives admins everything', () => {
    for (const p of ['/dashboard', '/users', '/models', '/settings', '/history']) expect(canAccess('Admin', p)).toBe(true)
  })
  it('keeps moderators out of users and models', () => {
    expect(canAccess('Moderator', '/users')).toBe(false)
    expect(canAccess('Moderator', '/models')).toBe(false)
    expect(canAccess('Moderator', '/alerts')).toBe(true)
  })
  it('limits users to dashboard, analyze and history', () => {
    expect(canAccess('User', '/analyze')).toBe(true)
    expect(canAccess('User', '/history')).toBe(true)
    expect(canAccess('User', '/comments')).toBe(false)
    expect(canAccess('User', '/settings')).toBe(false)
  })
  it('denies unknown roles', () => {
    expect(canAccess(undefined, '/dashboard')).toBe(false)
  })
  it('has a safe landing page', () => {
    expect(firstAllowedPath('User')).toBe('/dashboard')
  })
})
```

```js
// src/services/__tests__/mockApi.test.js
import { describe, expect, it } from 'vitest'
import { mockGetPredictionHistory, mockLogin } from '../mockApi'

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
```

(The mock exposes its functions with a `mock` prefix — `mockLogin`, `mockGetHealth`, `mockGetModels`, `mockPredictText`, `mockAnalyzeDocument`, `mockGetPredictionHistory`, `mockGetPrediction`, `mockGenerateReport`, `mockListReports`, `mockDownloadReport`, `mockGetModelMetrics`, `mockGetDatasetSummary`, `mockUpdateUserRole` — and `api.js` delegates to them. Tests import with a tiny wait override: export `setMockDelay(ms)` from mockApi and call `setMockDelay(0)` at the top of the test file.)

- [ ] **Step 3: Run `npm test`** — expect failures (modules missing).
- [ ] **Step 4: Implement** `errors.js`, `adapters.js`, `session.js`, `validation.js`, `categories.js`, `roles.js`, `apiClient.js`, `mockApi.js` additions, `api.js`. Real-mode `api.js` maps to the contract paths in the spec (`/health`, `/models`, `/predict`, `/predict/document`, `/predictions`, `/predictions/{id}`, `/reports`, `/reports/{id}/download`, `/models/metrics`, `/datasets/summary`, `/auth/login`, `PATCH /users/{id}` with `{role}`) and runs each response through the matching adapter. Query params are sent snake_case (`page_size`).
- [ ] **Step 5: Run `npm test`** — all pass.
- [ ] **Step 6: Build shared components** `useAsync.js`, `feedback.jsx`, `Drawer.jsx`, `PredictionResult.jsx`, and the two stub pages (each exports its named component rendering `<PageHeader title="…" description="Coming soon." />`). `PredictionResult` category bars: a labelled horizontal bar per category, width = score %, colour red ≥ 0.7, amber ≥ 0.4, else slate; value printed with `tabular-nums`.
- [ ] **Step 7: Write `.env.example`** (`VITE_USE_MOCK=true`, `VITE_API_URL=http://localhost:8000`), `docs/api-contract.md`, README section.
- [ ] **Step 8: Verify** `npm test`, `npx eslint src/services src/utils src/hooks src/components`, `npm run build` all pass. The app must still run exactly as before (App.jsx is untouched).

---

### Task 2: Analyze page — text + document

**Files:**
- Modify: `src/pages/AnalyzePage.jsx`
- Create: `src/components/analyze/TextAnalyzeForm.jsx`
- Create: `src/components/analyze/DocumentAnalyzePanel.jsx`
- Create: `src/components/analyze/FileDropzone.jsx`

**Interfaces:**
- Consumes: `api.getModels`, `api.predictText`, `api.analyzeDocument`, `validateCommentText`, `validateUploadFile`, `TEXT_MAX`, `ACCEPTED_EXTENSIONS`, `MAX_UPLOAD_BYTES`, `friendlyMessage`, `ApiError`, `PredictionResult`, `ErrorState`, `FieldError`, `useAsync`.
- Produces: `export function AnalyzePage({ defaultModelId, onPredictionComplete })`. Call `onPredictionComplete(prediction, { text, language, source, fileName })` once per successful text analysis, and once per document with the `overall` prediction, `text` = extracted text, `source` = `fileSourceType(file.name)`. Task 5 wires this in App.jsx.

**Behaviour:**
- Two tabs at the top of the form card: "Text" and "Document" (buttons with `role="tab"`, `aria-selected`, arrow-key switching). Result card stays on the right (existing two-column grid).
- Model select loads from `getModels()`; preselect `defaultModelId` if present in the list, else the model with `isDefault`, else first. While loading, show a disabled select with "Loading models…"; on error show `FieldError` with friendlyMessage and allow retry.
- Language select: English, Roman Urdu.
- Text tab: textarea, live counter `123 / 5,000` (turns red over max). Validate on submit and on blur after first submit; show `FieldError` linked with `aria-describedby`. Server `ApiError.fieldErrors.text` shows under the textarea. Other errors show `ErrorState` in the result card with Retry (re-sends the same payload). `Cmd/Ctrl+Enter` submits. Submit is ignored while a request is pending (guard with a ref, not only `disabled`). Keep the text after success (do not clear) so the user can tweak and re-run; add a small "Clear" ghost button.
- Document tab: `FileDropzone` (click to browse, drag over highlight, keyboard accessible: Enter/Space opens picker, `accept=".pdf,.docx,.jpg,.jpeg"`). Validate with `validateUploadFile` before upload; show the message and do not call the API. Show file name, size (KB/MB), type icon, Remove button. "Analyze document" button → progress bar (`role="progressbar"` with aria values) from `onProgress`. Result: `PredictionResult` for `overall`, then "Extracted text" collapsible (`<details>`), then "Flagged segments" listing segments with label Toxic, each with its badges and score, highlighted; "No toxic segments found" when none. Abort the upload when the component unmounts.
- Result card empty state text: "Results appear here after you analyze a comment or document." plus 2 example chips ("I hate this", "Tum jahil ho") that fill the textarea when clicked.
- Remove the old copy that says "mock" from the page header description; new description: "Check a comment or a PDF, DOCX or JPEG file for toxic content."

- [ ] Steps: implement the components; `npx eslint src/pages/AnalyzePage.jsx src/components/analyze`; `npm run build`. Manually check (with `npm run dev`, mock mode): double-click Analyze sends one request; 0-byte/`.png`/11 MB files show the right message; leaving the page mid-upload produces no console errors.

---

### Task 3: Prediction History page

**Files:**
- Modify (replace stub): `src/pages/HistoryPage.jsx`
- Create: `src/components/history/HistoryFilters.jsx`
- Create: `src/components/history/Pagination.jsx`

**Interfaces:**
- Consumes: `api.getPredictionHistory`, `api.getPrediction`, `useAsync`, `Drawer`, `PredictionResult`, `ErrorState`, `Skeleton`, `EmptyState`, `LabelBadge`, `SeverityBadge`, `PageHeader`.
- Produces: `export function HistoryPage()` (no props). Task 5 adds the route `/history`.

**Behaviour:**
- Header: title "Prediction History", description "Every comment and document the AI has analyzed."
- Filters row: search input (debounced 300 ms), Label (All / Toxic / Non-Toxic), Severity (All / Low / Medium / High), Source (All / Text / PDF / DOCX / JPEG), From and To date inputs, "Reset filters" ghost button shown only when any filter is set. Any filter change resets page to 1. Filters and page are mirrored in the URL query string (`useSearchParams`) so refresh and back button keep them.
- Table columns: Time, Content (one line, truncated, file name with icon when source ≠ text), Source, Label, Severity, Score (tabular-nums, right aligned), Model. Rows are buttons/keyboard focusable; Enter or click opens the drawer. On narrow screens (< 768 px) render cards instead of the table.
- Drawer: full text (scrollable, preserves line breaks), `PredictionResult`, metadata list (prediction ID with copy button, created at, language, source, file name).
- Pagination: "Showing 11–20 of 57", Previous/Next, page size select 10/25/50. Previous disabled on page 1, Next disabled on last page.
- States: first load → 5 skeleton rows; refetch → keep rows, dim them (`opacity-60`) with `aria-busy`; error → `ErrorState` with retry; zero results → `EmptyState` "No predictions match these filters" with Reset button; zero results and no filters → "No predictions yet" with a link to Analyze.

- [ ] Steps: implement; `npx eslint src/pages/HistoryPage.jsx src/components/history`; `npm run build`. Manually check: filter to nothing → empty state; go to page 3 then change a filter → page 1; refresh keeps filters.

---

### Task 4: Reports rework + Models page

**Files:**
- Modify: `src/pages/ReportsPage.jsx`
- Modify (replace stub): `src/pages/ModelsPage.jsx`
- Create: `src/components/reports/ReportGenerator.jsx`
- Create: `src/components/models/ConfusionMatrix.jsx`

**Interfaces:**
- Consumes: `api.generateReport`, `api.listReports`, `api.downloadReport`, `api.getModels`, `api.getModelMetrics`, `api.getDatasetSummary`, `isMockMode`, `useAsync`, `Drawer`, `ErrorState`, `Skeleton`, `EmptyState`, `ChartCard`, `PageHeader`, `CATEGORY_LABELS`, `friendlyMessage`.
- Produces: `export function ReportsPage({ stats, currentUser, onReportGenerated })` — calls `onReportGenerated(report)` after a successful generate (Task 5 uses it for log + notification + toast). `export function ModelsPage()`.

**ReportsPage behaviour:**
- Keep the two existing charts but make the model chart dynamic: build bars from `Object.entries(stats.modelCounts)` (Task 5 makes `modelCounts` keyed by model name), colours from a fixed palette by index.
- `ReportGenerator` card: Report type segmented control (Summary / Analytics), From / To dates (default last 7 days; To ≥ From validated with a message), "Generate report" button with pending state. Errors → inline `friendlyMessage`.
- Reports list from `listReports()` (refresh after generate, newest first): card with type, id, generated by, created at, date range, first 2 findings; "View" opens `Drawer` with all findings and content; "Download CSV" calls `downloadReport(id)` and saves via an object URL `<a download="<id>.csv">` (revoke URL after click).
- Loading skeleton cards; `ErrorState` on list failure.

**ModelsPage behaviour:**
- Header: "Models & Evaluation", description "Model versions, evaluation metrics and the training dataset."
- When `isMockMode()` show a small neutral notice: "Sample metrics. Real values load from the backend's /models/metrics endpoint."
- Model cards grid (from `getModels()` merged with `getModelMetrics()` by id): name, version, type, "Default" badge, four metrics (Accuracy, Precision, Recall, F1) as percentages with one decimal and `tabular-nums`.
- Comparison bar chart (recharts) of F1 by model; per-label F1 table (rows = CATEGORY_LABELS, columns = models).
- `ConfusionMatrix` for the selected model (select above it, default = default model): 2×2 grid labelled Predicted toxic / non-toxic vs Actual toxic / non-toxic, counts with thousands separators.
- Dataset overview card from `getDatasetSummary()`: rows, clean rows and clean %, horizontal bars per label count with value and % of rows; note "Comments can carry more than one label."
- Loading skeletons and `ErrorState` per section (one failing section must not blank the page).

- [ ] Steps: implement; `npx eslint src/pages/ReportsPage.jsx src/pages/ModelsPage.jsx src/components/reports src/components/models`; `npm run build`.

---

### Task 5: App shell — routing, roles, health, login, settings, users, errors

**Files:**
- Modify: `src/App.jsx`
- Modify: `src/layouts/AppLayout.jsx`
- Modify: `src/pages/LoginPage.jsx`
- Modify: `src/pages/SettingsPage.jsx`
- Modify: `src/pages/UsersPage.jsx`
- Modify: `src/pages/DashboardPage.jsx` (only if it reads `stats.modelCounts` with fixed keys)
- Create: `src/components/ErrorBoundary.jsx`
- Create: `src/components/RequireRole.jsx`
- Create: `src/components/HealthIndicator.jsx`
- Create: `src/pages/NotFoundPage.jsx`
- Create: `src/hooks/useHealth.js`

**Interfaces:**
- Consumes: everything from Task 1; `AnalyzePage({ defaultModelId, onPredictionComplete })` (Task 2); `HistoryPage()` (Task 3); `ReportsPage({ stats, currentUser, onReportGenerated })`, `ModelsPage()` (Task 4).
- Produces: `useHealth()` → `{ health, error, checking, lastCheckedAt, check }` polling `getHealth()` every 30 s and on window focus; `RequireRole({ role, path, children })`; `ErrorBoundary({ children })` keyed by pathname so navigating resets it.

**Behaviour:**
- Session: replace `toxiguard-user` handling with `loadSession/saveSession/clearSession`. `currentUser = session?.user`. Login calls `api.login`; on `ApiError` show its message inline on the Login page (not a toast). Logout clears session.
- Login page: inline error banner (`role="alert"`) above the button; email and password `required`; show/hide password toggle; "Demo accounts" section listing the three emails (click fills email + `password`). Default field values: admin email + `password`.
- Routes: add `/history` → `HistoryPage`, `/models` → `ModelsPage`. Wrap each protected route element in `RequireRole` using `canAccess(user.role, path)`; denied → toast "You don't have access to that page." and redirect to `firstAllowedPath`. Signed-in unknown path → `NotFoundPage` (link back to dashboard); signed-out unknown path → `/login`.
- Wrap `<Outlet />` area in `ErrorBoundary` (fallback: `ErrorState` with "Reload page" button).
- Navigation: add "Prediction History" (`/history`, icon `History`) after Analyze, "Models" (`/models`, icon `BrainCircuit`) before Settings; filter items with `canAccess`. Show the role under the user's name in the profile area.
- `HealthIndicator` in the header (right side, before the bell): mock mode → neutral pill "Mock mode"; online → green dot "API online" + model name on ≥ md screens; offline → red dot "API offline". Tooltip/title gives last check time. Click → `/settings#connection` for Admin/Moderator.
- Offline banner below the header (real mode, or mock with Simulate offline): "Can't reach the ToxiGuard API. Results may be out of date." with "Retry" calling `check()`.
- `handleAnalyze` becomes `handlePredictionComplete(prediction, { text, language, source, fileName })`: add a comment row (map `prediction.model.name` into `model`, keep existing fields), logs, notification, and a High alert exactly as today. Stats: `modelCounts` becomes a count by `comment.model` name (dynamic keys); update every reader of `modelCounts` / `stats.modelCounts` in files you own.
- Pass `defaultModelId={settings.modelPreference}` to AnalyzePage; `settings.modelPreference` now stores a model id (default `'svm-tfidf'`; update `defaultSettings` in `src/data/mockData.js` — this file is owned by Task 5).
- Reports: `onReportGenerated(report)` adds log + notification + toast. Remove the old `reports` state from App.
- Settings page: new "Connection" card (`id="connection"`) at the top: mode (Mock / Live), API URL (`getApiBaseUrl()`), status from `useHealth`, last checked, "Test connection" button (pending state, toast with result), and in mock mode a "Simulate API offline" switch bound to `setMockOffline`. Model preference select loads from `getModels()` (value = id). Remove "demo"/"local only" wording; keep the JSON snapshot card.
- Users page: Admins see a role `<select>` per row (Admin/Moderator/User) calling `api.updateUserRole`; optimistic update, revert + toast on error. Others see the role as a badge. An admin cannot change their own role (select disabled with title "You can't change your own role").

- [ ] Steps: implement; `npx eslint src/App.jsx src/layouts src/pages/LoginPage.jsx src/pages/SettingsPage.jsx src/pages/UsersPage.jsx src/pages/NotFoundPage.jsx src/components/ErrorBoundary.jsx src/components/RequireRole.jsx src/components/HealthIndicator.jsx src/hooks/useHealth.js`; `npm run build`. Manually check: wrong password → "Invalid credentials"; user@ sees only Dashboard/Analyze/History and typing `/users` redirects with a toast; Simulate offline shows banner and red pill; unknown URL shows 404 page.

---

### Task 6: Polish with emil-design-eng

**Files:** `src/index.css`, `src/components/**`, `src/layouts/AppLayout.jsx`, `src/pages/**` (styling and motion only — no behaviour changes).

- [ ] **Step 1:** Invoke the `emil-design-eng` skill and read it fully. Also read `review-animations/STANDARDS.md` from the installed skills.
- [ ] **Step 2:** Audit the app against the skill and write the findings list (file:line, issue, fix) to `docs/superpowers/plans/2026-10-31-polish-audit.md`.
- [ ] **Step 3:** Apply fixes. Must include at minimum:
  - Easing tokens in `index.css` (`--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`) used by all transitions; UI durations ≤ 250 ms; nothing uses `ease-in` for entering elements; no `transition: all` (replace Tailwind `transition` on buttons with explicit properties).
  - Press feedback: buttons `active:scale-[0.97]` with transform transition.
  - Dropdowns (search, notifications, profile) scale from their trigger origin, enter from `scale(0.95)` + opacity, not from `scale(0)`; Drawer slides with ease-out and exits faster than it enters.
  - Toasts: enter/exit with transform + opacity; stacked toasts keep consistent spacing.
  - `@media (prefers-reduced-motion: reduce)` disables movement (keep opacity fades) including `shield-pulse`.
  - Numbers in metrics, tables and counters use `tabular-nums`.
  - Hover effects wrapped for pointer devices only (`@media (hover: hover) and (pointer: fine)`) where they move or scale elements.
  - Focus-visible rings consistent across buttons, tabs, rows, inputs.
  - Skeleton shimmer subtle and disabled under reduced motion.
  - Login card entrance: replace the 700 ms transition with ≤ 400 ms ease-out, no blur.
- [ ] **Step 4:** `npm run lint`, `npm test`, `npm run build` pass. No behaviour changes.

---

### Wave 4: Coordinator verification

- [ ] `npm run lint`, `npm test`, `npm run build`.
- [ ] Browser pass (desktop and 375 px) through every page as Admin, Moderator and User; Review Focus items 1–5; Simulate offline; wrong password; 404.
- [ ] Commit on `main` with a descriptive message and push to `origin main`.
