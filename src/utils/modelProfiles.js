// Display names and facts for the backend's models. UI only: the API keeps its own names and ids.
// The settings below come from src/train_combined.py in the backend; update them if you retrain with other values.

export const MODEL_PROFILES = {
  'svm-tfidf': {
    apiName: 'Multilingual SVM (TF-IDF)',
    name: 'Ultron',
    tagline: 'The all-rounder. Best on Urdu comments.',
    algorithm: 'Linear Support Vector Machine (LinearSVC)',
    setting: 'C = 0.25',
    threshold: '-0.10 (tuned on validation comments)',
    file: 'combined_model.joblib (12 MB)',
  },
  'logreg-tfidf': {
    apiName: 'Logistic Regression (TF-IDF)',
    name: 'Oracle',
    tagline: 'Probability based. Best at spotting threats.',
    algorithm: 'Logistic Regression (liblinear)',
    setting: 'C = 4',
    threshold: '-0.30 (tuned on validation comments)',
    file: 'combined_logistic.joblib (15 MB)',
  },
  'logreg-baseline': {
    apiName: 'Logistic Regression baseline',
    name: 'Scout',
    tagline: 'The simple baseline. Fewer false alarms, misses more threats.',
    algorithm: 'Logistic Regression (liblinear), not tuned',
    setting: 'C = 1',
    threshold: '0.00 (the classifier default)',
    file: 'combined_baseline.joblib (15 MB)',
  },
}

/** Shared by all three: one text-to-numbers step and the same training comments. */
export const SHARED_FACTS = [
  ['Text features', 'TF-IDF: words and word pairs (up to 150,000) plus 2 to 5 letter chunks (up to 200,000)'],
  ['Languages', 'English, Urdu, Roman Urdu and mixed'],
  ['Toxic training data', '68,414 comments, including 8,000 made by joining two languages'],
  ['Category training data', '102,124 English comments (severe toxic, obscene, threat, insult, identity hate)'],
]

const BY_API_NAME = Object.fromEntries(Object.values(MODEL_PROFILES).map((profile) => [profile.apiName, profile.name]))

/** Names the backend does not know about (older history records, sample data) are shown unchanged. */
export const displayName = (apiName) => BY_API_NAME[apiName] ?? apiName
