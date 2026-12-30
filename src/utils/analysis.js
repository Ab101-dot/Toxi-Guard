// The demo classifier is keyword based. It compares whole words and phrases only, so "skills" is
// not "kill", "diet" is not "die" and "whatever" is not "hate".
const TOXIC_TERMS = [
  'hate', 'hates', 'hated', 'hating', 'hateful',
  'stupid', 'idiot', 'idiots', 'idiotic', 'loser', 'losers', 'moron', 'morons', 'dumb',
  'jahil', 'bewakoof', 'bakwas', 'gali', 'gaali', 'galiyan', 'abusive',
]

// Threats and violent language. Only the verb forms are listed, so "killer whale" and "skilled" stay clean.
const SEVERE_TERMS = [
  'kill', 'kills', 'killed', 'killing',
  'burn', 'burns', 'burned', 'burnt', 'burning',
  'die', 'dies', 'died', 'dying',
  'threat', 'threats', 'threaten', 'threatens', 'threatened',
  'attack', 'attacks', 'attacked',
  'maar dunga', 'maar dalunga', 'maar do', 'maar dena', 'maar denge', 'jaan se', 'jan se', 'qatal',
]

const clamp = (value, min, max) => Math.min(Math.max(value, min), max)
const round2 = (value) => Number(value.toFixed(2))

// Small, fixed nudges so different models give slightly different scores for the same text.
const MODEL_OFFSETS = { 'svm-tfidf': 0, lstm: -0.02, bert: 0.02, roberta: 0.03 }
const offsetFor = (modelId) => MODEL_OFFSETS[modelId] ?? 0

/** Lowercases and reduces text to words separated by single spaces. Letters, digits and apostrophes are kept. */
export function normalizeWords(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}']+/gu, ' ')
    .trim()
}

/** Every term in the list that appears in the text as a whole word or whole phrase. */
export function matchTerms(text, terms) {
  const padded = ` ${normalizeWords(text)} `
  return terms.filter((term) => padded.includes(` ${term} `))
}

export const hasTerm = (text, terms) => matchTerms(text, terms).length > 0

export function analyzeCommentText(content, { modelId } = {}) {
  const offset = offsetFor(modelId)
  const toxicHits = matchTerms(content, TOXIC_TERMS)
  const severeHits = matchTerms(content, SEVERE_TERMS)

  if (severeHits.length > 0) {
    return {
      label: 'Toxic',
      toxicityScore: round2(clamp(0.96 + offset, 0, 0.99)),
      severity: 'High',
      action: 'Escalate to security review and notify senior moderators.',
    }
  }

  if (toxicHits.length > 0) {
    const score = round2(clamp(0.64 + toxicHits.length * 0.11 + offset, 0.6, 0.94))
    const high = score >= 0.82
    return {
      label: 'Toxic',
      toxicityScore: score,
      severity: high ? 'High' : 'Medium',
      action: high
        ? 'Queue for urgent moderator review and freeze the thread if needed.'
        : 'Send to moderation queue and issue a user warning.',
    }
  }

  const safeScore = round2(clamp(0.08 + String(content ?? '').length / 500 + offset, 0.04, 0.33))
  return {
    label: 'Non-Toxic',
    toxicityScore: safeScore,
    severity: 'Low',
    action: 'No action required. Keep monitoring conversation context.',
  }
}

export function formatPercent(value) {
  return `${Math.round(value * 100)}%`
}

export function severityTone(severity) {
  if (severity === 'High') return 'high'
  if (severity === 'Medium') return 'medium'
  return 'low'
}
