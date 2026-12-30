export const TEXT_MIN = 3
export const TEXT_MAX = 5000
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
export const ACCEPTED_EXTENSIONS = ['.pdf', '.docx', '.jpg', '.jpeg']

export function validateCommentText(text) {
  const trimmed = (text ?? '').trim()
  if (!trimmed) return 'Enter a comment to analyze.'
  if (trimmed.length < TEXT_MIN) return `Comment must be at least ${TEXT_MIN} characters.`
  if (trimmed.length > TEXT_MAX) return `Comment must be ${TEXT_MAX.toLocaleString('en-US')} characters or fewer.`
  return null
}

function extensionOf(name = '') {
  const dot = name.lastIndexOf('.')
  return dot === -1 ? '' : name.slice(dot).toLowerCase()
}

export function validateUploadFile(file) {
  if (!ACCEPTED_EXTENSIONS.includes(extensionOf(file?.name))) return 'Only PDF, DOCX and JPEG files are supported.'
  if (!file.size) return 'This file is empty.'
  if (file.size > MAX_UPLOAD_BYTES) return 'File is larger than 10 MB.'
  return null
}

export function fileSourceType(name) {
  const ext = extensionOf(name)
  if (ext === '.pdf') return 'pdf'
  if (ext === '.docx') return 'docx'
  if (ext === '.jpg' || ext === '.jpeg') return 'jpeg'
  return null
}

// Severity thresholds are percentages of the toxicity score. Medium must stay below High.
export const HIGH_THRESHOLD_RANGE = { min: 70, max: 98 }
export const MEDIUM_THRESHOLD_RANGE = { min: 40, max: 84 }
export const SUPPORTED_LANGUAGES = ['English', 'Roman Urdu', 'Urdu']

/** Highest value the medium slider may take while high is `high`. */
export const mediumCeiling = (high) => Math.min(MEDIUM_THRESHOLD_RANGE.max, high - 1)
/** Lowest value the high slider may take while medium is `medium`. */
export const highFloor = (medium) => Math.max(HIGH_THRESHOLD_RANGE.min, medium + 1)

/** Returns { thresholds?, languages? } messages for settings that cannot be saved, or an empty object when they are fine. */
export function validateSettings(settings) {
  const errors = {}
  const high = Number(settings?.highSeverityThreshold)
  const medium = Number(settings?.mediumSeverityThreshold)
  if (!Number.isFinite(high) || !Number.isFinite(medium)) {
    errors.thresholds = 'Enter both severity thresholds.'
  } else if (medium >= high) {
    errors.thresholds = `Medium (${medium}%) must be lower than High (${high}%).`
  } else if (high < HIGH_THRESHOLD_RANGE.min || high > HIGH_THRESHOLD_RANGE.max) {
    errors.thresholds = `High must be between ${HIGH_THRESHOLD_RANGE.min}% and ${HIGH_THRESHOLD_RANGE.max}%.`
  } else if (medium < MEDIUM_THRESHOLD_RANGE.min || medium > MEDIUM_THRESHOLD_RANGE.max) {
    errors.thresholds = `Medium must be between ${MEDIUM_THRESHOLD_RANGE.min}% and ${MEDIUM_THRESHOLD_RANGE.max}%.`
  }
  const languages = Array.isArray(settings?.languageSupport) ? settings.languageSupport.filter((item) => SUPPORTED_LANGUAGES.includes(item)) : []
  if (languages.length === 0) errors.languages = 'Keep at least one language switched on.'
  return errors
}
