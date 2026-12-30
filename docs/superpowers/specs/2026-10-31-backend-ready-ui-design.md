# ToxiGuard UI — Backend-Ready Design

Date: 2026-10-31 · Scope: frontend only (React 19 + Vite + Tailwind 4)

## Goal

Make every screen ready for the FastAPI backend (DDD, scikit-learn SVM, MongoDB) described in
the backend roadmap and the FYP Phase 1/2 documents, so that switching from mock data to the
real API is one environment variable. Then polish the UI using Emil Kowalski's
`emil-design-eng` skill.

Not in scope: backend code, Docker, MongoDB, deployment.

## Decisions (made on the user's behalf, can be revisited)

| Question | Decision | Why |
|---|---|---|
| Model choice | The backend reports its models (`GET /models`). SVM is the default; LSTM/BERT/RoBERTa show if offered. | Works with both the docs and the new SVM backend. |
| Extra scope | Model evaluation page, role-based access, dataset overview (read-only). | Release criteria need accuracy/precision/recall/F1; Phase 2 names an Authentication module with roles; UC-06 covers datasets. |
| Mock vs real | `VITE_USE_MOCK` (default `true`) switches the whole service layer. `VITE_API_URL` sets the base URL. | The demo keeps working with no backend running. |
| Tests | Vitest for the pure modules only (adapters, validation). | No test setup exists today; pure functions give the most value per test. |

## Requirement map

| Source | Requirement | Where in the UI |
|---|---|---|
| Roadmap 1, 4 | AI prediction service, `/predict`, `/health` | Analyze page, health pill, Settings → Connection |
| Roadmap 3 | Input validation | Analyze text + document validation, server 422 field errors |
| Roadmap 6 | Prediction history | New `/history` page |
| Roadmap 7 | PDF / DOCX / JPEG uploads | Analyze page → Document tab |
| Roadmap 8 | Report generation | Reports page generator + download |
| Roadmap 9 | Error handling | Error boundary, 404, ErrorState with retry, offline banner, login errors |
| Phase 2 TC-06 | Wrong password → "Invalid credentials" | Login page |
| Phase 2 modules | Authentication + roles | Role-based nav and route guard, Users page role editing |
| Phase 1 UC-07 / release criteria | Model metrics | New `/models` page |
| Phase 1 UC-06 | Dataset | Dataset overview card on `/models` |
| Dataset (Jigsaw) | 6 labels | Category breakdown on every prediction |

## Architecture

```
pages/*  ──►  services/api.js  ──►  apiClient.js (fetch)  ──►  FastAPI
                    │                     │
                    │                adapters.js (snake_case → camelCase)
                    └──►  mockApi.js  (same return shapes)
```

- `src/services/apiClient.js`: `request(path, {method, body, signal, timeoutMs})`. Base URL from
  `import.meta.env.VITE_API_URL` (default `http://localhost:8000`). Adds `Authorization: Bearer`
  from stored session. 15s timeout via AbortController. Throws `ApiError`.
- `src/services/errors.js`: `ApiError { status, code, message, fieldErrors }`. Maps
  network failure → `code: 'NETWORK'`, timeout → `'TIMEOUT'`, 401 → `'UNAUTHORIZED'`,
  413 → `'FILE_TOO_LARGE'`, 415 → `'UNSUPPORTED_FILE'`, FastAPI 422 `detail[]` → `fieldErrors`
  keyed by the last `loc` entry. `friendlyMessage(error)` gives plain-language text.
- `src/services/adapters.js`: pure functions `toPrediction`, `toHistoryPage`, `toReport`,
  `toModelInfo`, `toModelMetrics`, `toHealth`, `toDatasetSummary`. Mirrors the backend's
  `presentation/adapters`.
- `src/services/api.js`: the only module pages import. Each function picks mock or real.
- `src/services/mockApi.js`: extended to return the same camelCase shapes, with realistic delays.
  Supports a "simulate offline" flag (Settings) so error states can be demoed.
- `src/utils/validation.js`: `validateCommentText`, `validateUploadFile`. Limits: text 3–5000
  chars after trim; files `.pdf`, `.docx`, `.jpg`, `.jpeg`, max 10 MB.
- `docs/api-contract.md`: endpoints and JSON shapes the UI expects, for the backend team.

### API contract (expected by the UI)

| Method | Path | Request | Response (snake_case) |
|---|---|---|---|
| GET | `/health` | — | `{status, model_loaded, model_name, version}` |
| GET | `/models` | — | `[{id, name, version, type, is_default}]` |
| POST | `/predict` | `{text, language, model_id}` | `Prediction` |
| POST | `/predict/document` | multipart `file`, `language`, `model_id` | `{document_id, file_name, file_type, extracted_text, overall: Prediction, segments: [{index, text, prediction: Prediction}]}` |
| GET | `/predictions` | `page, page_size, label, severity, source, q, from, to` | `{items: [HistoryItem], page, page_size, total}` |
| GET | `/predictions/{id}` | — | `HistoryItem` |
| POST | `/reports` | `{report_type, from, to}` | `Report` |
| GET | `/reports` | — | `[Report]` |
| GET | `/reports/{id}/download?format=csv` | — | file |
| GET | `/models/metrics` | — | `[{model_id, accuracy, precision, recall, f1, per_label: {label: f1}, confusion: {tp, fp, tn, fn}}]` |
| GET | `/datasets/summary` | — | `{name, rows, clean_rows, label_counts: {label: n}}` |
| POST | `/auth/login` | `{email, password}` | `{token, user: {id, name, email, role}}` |

`Prediction = {prediction_id, label: "Toxic"|"Non-Toxic", toxicity_score, severity: "Low"|"Medium"|"High", categories: {toxic, severe_toxic, obscene, threat, insult, identity_hate}, model: {id, name, version}, processing_ms, created_at}`

`HistoryItem = Prediction + {text, language, source: "text"|"pdf"|"docx"|"jpeg", file_name?}`

## Screens

1. **Analyze** (`/analyze`): two tabs, *Text* and *Document*.
   - Text: textarea with live character counter, inline validation, language
     (English / Roman Urdu), model select filled from `getModels()`. Server field errors show
     under the field.
   - Document: drop zone (click or drag), type and size checks before upload, upload progress,
     extracted-text preview (collapsible), overall result plus a list of flagged segments.
   - Shared `PredictionResult` component: label, severity, score, six category bars, model
     name + version, processing time, prediction ID, suggested action.
2. **Prediction History** (`/history`): filters (search, label, severity, source, date range),
   paginated table, row opens a detail drawer with `PredictionResult` + full text. Loading
   skeleton, empty state, error state with retry.
3. **Reports**: generator form (type Summary / Analytics, date range), list of reports, view
   detail, download CSV (mock builds the file in the browser).
4. **Models** (`/models`): model cards (default badge), metrics table, per-label F1 bars,
   confusion matrix, dataset overview using the real `train_data.csv` counts: 159,571 rows,
   143,346 clean; toxic 15,294, severe_toxic 1,595, obscene 8,449, threat 478, insult 7,877,
   identity_hate 1,405. Mock metrics are labelled "Sample metrics" until the backend supplies them.
5. **Layout**: API health pill in the header (Online · model name / Offline / Mock mode),
   polled every 30s. Offline banner when health fails in real mode.
6. **Settings**: new Connection section (API URL, mode, last check, Test connection button,
   Simulate offline toggle in mock mode). Model preference list comes from `getModels()`.
7. **Login**: mock accepts `admin@`, `moderator@`, `user@toxiguard.demo` with password
   `password`; anything else shows "Invalid credentials". Demo accounts listed under the form.
8. **Roles**:
   - Admin: everything.
   - Moderator: everything except Users and Models.
   - User: Dashboard, Analyze, History.
   - Nav hides items; `RequireRole` route guard redirects to `/dashboard` with a toast.
   - Users page: admins change roles with a select.
9. **Errors**: `ErrorBoundary` around routed pages, `NotFoundPage` for unknown routes when
   signed in, `ErrorState` (message + retry) and `Skeleton` components.

## Polish (after features)

Apply `emil-design-eng` across the app: custom ease-out curves, press feedback on buttons,
origin-aware dropdown/drawer motion, durations under 300ms, no motion on keyboard actions,
`prefers-reduced-motion` support, tabular numbers for metrics, consistent shadows and borders.

## Verification

`npm run lint`, `npm run build`, `npx vitest run`, then a browser pass over every screen and
role, both widths (desktop and 375px), and the error states via Simulate offline.
