# ToxiGuard API contract (expected by the UI)

The UI calls these endpoints when `VITE_USE_MOCK=false`. Base URL comes from `VITE_API_URL`
(default `http://localhost:8000`). All JSON is `snake_case`; `src/services/adapters.js` converts
it to camelCase. Authenticated calls send `Authorization: Bearer <token>`.

## Endpoints

| Method | Path | Request | Response (snake_case) |
|---|---|---|---|
| GET | `/health` | none | `{status, model_loaded, model_name, version}` |
| GET | `/models` | none | `[{id, name, version, type, is_default}]` |
| POST | `/predict` | `{text, language, model_id}` | `Prediction` |
| POST | `/predict/document` | multipart `file`, `language`, `model_id` | `{document_id, file_name, file_type, extracted_text, overall: Prediction, segments: [{index, text, prediction: Prediction}]}` |
| GET | `/predictions` | query `page, page_size, label, severity, source, q, from, to` | `{items: [HistoryItem], page, page_size, total}` |
| GET | `/predictions/{id}` | none | `HistoryItem` |
| POST | `/reports` | `{report_type, from, to}` | `Report` |
| GET | `/reports` | none | `[Report]` |
| GET | `/reports/{id}/download?format=csv` | none | file |
| GET | `/models/metrics` | none | `[{model_id, accuracy, precision, recall, f1, per_label: {label: f1}, confusion: {tp, fp, tn, fn}}]` |
| GET | `/datasets/summary` | none | `{name, rows, clean_rows, label_counts: {label: n}}` |
| POST | `/auth/login` | `{email, password}` | `{token, user: {id, name, email, role}}` |
| PATCH | `/users/{id}` | `{role}` | `{id, role}` |

## Shapes

`Prediction = {prediction_id, label: "Toxic"|"Non-Toxic", toxicity_score, severity: "Low"|"Medium"|"High", categories: {toxic, severe_toxic, obscene, threat, insult, identity_hate}, model: {id, name, version}, processing_ms, created_at}`

`HistoryItem = Prediction + {text, language, source: "text"|"pdf"|"docx"|"jpeg", file_name?}`

`Report = {id, type, generated_by, created_at, from, to, findings: [string], content}`

Scores are numbers in `[0, 1]`. `created_at` is an ISO 8601 string. `from` and `to` are `YYYY-MM-DD`.
`categories` and `processing_ms` are optional; the UI shows "Category scores unavailable" without them.

## Errors

Non-2xx responses may carry a FastAPI-style body. The UI maps status codes to friendly messages:
400 bad request, 401 unauthorized, 403 forbidden, 404 not found, 413 file too large (10 MB),
415 unsupported file (PDF, DOCX, JPEG only), 422 validation, 429 rate limited, 5xx server.

- `{"detail": "Invalid credentials"}` (string): shown as the message.
- `{"detail": [{"loc": ["body", "text"], "msg": "Text too short", "type": "value_error"}]}` (422):
  each entry becomes a field error keyed by the last `loc` item (here `text`).

## Examples

### GET /health
```json
{ "status": "ok", "model_loaded": true, "model_name": "SVM (TF-IDF)", "version": "1.0.0" }
```

### GET /models
```json
[
  { "id": "svm-tfidf", "name": "SVM (TF-IDF)", "version": "1.0.0", "type": "scikit-learn", "is_default": true },
  { "id": "bert", "name": "BERT", "version": "0.9.0", "type": "transformers", "is_default": false }
]
```

### POST /predict
Request:
```json
{ "text": "Tum jahil ho aur ye bakwas hai", "language": "Roman Urdu", "model_id": "svm-tfidf" }
```
Response:
```json
{
  "prediction_id": "PRD-2001",
  "label": "Toxic",
  "toxicity_score": 0.86,
  "severity": "High",
  "categories": { "toxic": 0.86, "severe_toxic": 0.52, "obscene": 0.09, "threat": 0.09, "insult": 0.69, "identity_hate": 0.09 },
  "model": { "id": "svm-tfidf", "name": "SVM (TF-IDF)", "version": "1.0.0" },
  "processing_ms": 210,
  "created_at": "2026-10-31T10:00:00Z"
}
```

### POST /predict/document
Multipart form fields: `file` (PDF, DOCX, JPG or JPEG, up to 10 MB), `language`, `model_id`.
```json
{
  "document_id": "DOC-2002",
  "file_name": "report.pdf",
  "file_type": "pdf",
  "extracted_text": "Text extracted from report.pdf\n\nThank you all. You are a stupid person.",
  "overall": {
    "prediction_id": "PRD-2003", "label": "Toxic", "toxicity_score": 0.86, "severity": "High",
    "categories": { "toxic": 0.86, "severe_toxic": 0.52, "obscene": 0.09, "threat": 0.09, "insult": 0.69, "identity_hate": 0.09 },
    "model": { "id": "svm-tfidf", "name": "SVM (TF-IDF)", "version": "1.0.0" },
    "processing_ms": 180, "created_at": "2026-10-31T10:01:00Z"
  },
  "segments": [
    {
      "index": 0,
      "text": "Thank you all.",
      "prediction": {
        "prediction_id": "PRD-2004", "label": "Non-Toxic", "toxicity_score": 0.1, "severity": "Low",
        "categories": { "toxic": 0.1, "severe_toxic": 0.01, "obscene": 0.01, "threat": 0.01, "insult": 0.01, "identity_hate": 0.01 },
        "model": { "id": "svm-tfidf", "name": "SVM (TF-IDF)", "version": "1.0.0" },
        "processing_ms": 150, "created_at": "2026-10-31T10:01:00Z"
      }
    }
  ]
}
```

### GET /predictions?page=1&page_size=10&label=Toxic&source=text&q=hate&from=2026-10-01&to=2026-10-31
```json
{
  "items": [
    {
      "prediction_id": "PRD-2001", "label": "Toxic", "toxicity_score": 0.94, "severity": "High",
      "categories": { "toxic": 0.94, "severe_toxic": 0.56, "obscene": 0.09, "threat": 0.09, "insult": 0.75, "identity_hate": 0.09 },
      "model": { "id": "roberta", "name": "RoBERTa", "version": "0.9.0" },
      "processing_ms": 240, "created_at": "2026-10-31T10:00:00Z",
      "text": "I hate this community, you are all stupid.", "language": "English", "source": "text"
    }
  ],
  "page": 1,
  "page_size": 10,
  "total": 1
}
```
A page past the end returns `items: []` with the real `total`.

### GET /predictions/{id}
```json
{
  "prediction_id": "PRD-2001", "label": "Toxic", "toxicity_score": 0.94, "severity": "High",
  "categories": { "toxic": 0.94, "severe_toxic": 0.56, "obscene": 0.09, "threat": 0.09, "insult": 0.75, "identity_hate": 0.09 },
  "model": { "id": "roberta", "name": "RoBERTa", "version": "0.9.0" },
  "processing_ms": 240, "created_at": "2026-10-31T10:00:00Z",
  "text": "I hate this community, you are all stupid.", "language": "English", "source": "pdf", "file_name": "report.pdf"
}
```

### POST /reports
Request:
```json
{ "report_type": "Summary", "from": "2026-10-01", "to": "2026-10-31" }
```
Response (also the element shape of `GET /reports`):
```json
{
  "id": "RPT-702",
  "type": "Summary",
  "generated_by": "Arslan Ahmed",
  "created_at": "2026-10-31T10:05:00Z",
  "from": "2026-10-01",
  "to": "2026-10-31",
  "findings": ["120 comments were analyzed in this period.", "31 comments (26%) were classified as toxic.", "9 comments were high severity and need escalation."],
  "content": "120 comments were analyzed in this period.\n31 comments (26%) were classified as toxic.\n9 comments were high severity and need escalation."
}
```

### GET /reports
```json
[ { "id": "RPT-702", "type": "Summary", "generated_by": "Arslan Ahmed", "created_at": "2026-10-31T10:05:00Z", "from": null, "to": null, "findings": ["..."], "content": "..." } ]
```

### GET /reports/{id}/download?format=csv
Returns the file body (`text/csv`), for example:
```csv
report_id,type,created_at,finding_number,finding
RPT-702,Summary,2026-10-31T10:05:00Z,1,"120 comments were analyzed in this period."
```

### GET /models/metrics
```json
[
  {
    "model_id": "svm-tfidf", "accuracy": 0.945, "precision": 0.82, "recall": 0.71, "f1": 0.76,
    "per_label": { "toxic": 0.76, "severe_toxic": 0.38, "obscene": 0.79, "threat": 0.31, "insult": 0.7, "identity_hate": 0.46 },
    "confusion": { "tp": 2795, "fp": 614, "tn": 27364, "fn": 1142 }
  }
]
```

### GET /datasets/summary
```json
{
  "name": "Jigsaw Toxic Comment (train_data.csv)",
  "rows": 159571,
  "clean_rows": 143346,
  "label_counts": { "toxic": 15294, "severe_toxic": 1595, "obscene": 8449, "threat": 478, "insult": 7877, "identity_hate": 1405 }
}
```

### POST /auth/login
Request:
```json
{ "email": "admin@toxiguard.demo", "password": "password" }
```
Response:
```json
{ "token": "eyJhbGciOi...", "user": { "id": "USR-01", "name": "Arslan Ahmed", "email": "admin@toxiguard.demo", "role": "Admin" } }
```
Roles are `Admin`, `Moderator` or `User`. A wrong password returns 401 with `{"detail": "Invalid credentials"}`.

### PATCH /users/{id}
Request:
```json
{ "role": "Moderator" }
```
Response:
```json
{ "id": "USR-03", "role": "Moderator" }
```

## Planned endpoints

These screens still run on built-in sample data in the browser. When `VITE_USE_MOCK=false` each of them shows a
"Sample data" pill until the endpoint below exists and `src/services/api.js` calls it. The shapes are suggestions,
not a promise; the UI will adapt through `adapters.js`. `PATCH /alerts/{id}` and `PATCH /users/{id}` are already
called by the UI in live mode, so they should be built first.

| Screen | Method | Path | Request | Response (snake_case) |
|---|---|---|---|---|
| Dashboard | GET | `/dashboard/stats` | none | `DashboardStats` |
| Moderation Queue | GET | `/comments` | query `page, page_size, label, severity, status, language, q` | `{items: [Comment], page, page_size, total}` |
| Moderation Queue | PATCH | `/comments/{id}` | `{status: "Pending Review"\|"Reviewed"\|"Dismissed"}` | `{id, status}` |
| Alerts | GET | `/alerts` | query `status, severity` | `[Alert]` |
| Alerts | PATCH | `/alerts/{id}` | `{status: "Pending"\|"Resolved"}` | `{id, status}` |
| Activity Logs | GET | `/logs` | query `page, page_size, type` | `{items: [LogEntry], page, page_size, total}` |
| Users | GET | `/users` | none | `[User]` |

```
DashboardStats = {total_comments, toxic_comments, toxic_rate, high_severity_alerts, average_score,
                  severity_counts: {Low, Medium, High}, language_counts: {English, "Roman Urdu"},
                  model_counts: {model_name: n}, timeline: [{time, comments}]}
Comment  = {id, user_id, content, language, model, label, toxicity_score, severity, status, created_at}
Alert    = {id, prediction_id, comment_id, severity, message, status, created_at}
LogEntry = {id, type, actor, message, timestamp}
User     = {id, name, email, role: "Admin"|"Moderator"|"User", status: "Active"|"Suspended", created_at}
```

`created_at` and `timestamp` are ISO 8601 strings; the UI shows them in the viewer's local time as `YYYY-MM-DD HH:mm`.
All of these return 401 for a missing or expired token, which signs the user out.

### GET /dashboard/stats
```json
{
  "total_comments": 128, "toxic_comments": 41, "toxic_rate": 32, "high_severity_alerts": 5, "average_score": 38,
  "severity_counts": { "Low": 87, "Medium": 24, "High": 17 },
  "language_counts": { "English": 96, "Roman Urdu": 32 },
  "model_counts": { "SVM (TF-IDF)": 70, "RoBERTa": 58 },
  "timeline": [{ "time": "08:00", "comments": 6 }, { "time": "09:00", "comments": 11 }]
}
```

### PATCH /alerts/{id}
Request:
```json
{ "status": "Resolved" }
```
Response:
```json
{ "id": "ALT-501", "status": "Resolved" }
```
