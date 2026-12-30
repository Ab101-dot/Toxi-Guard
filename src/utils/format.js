const pad = (n) => String(n).padStart(2, '0')
const LOCAL_STAMP = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/

/** Parses an ISO timestamp or a local "YYYY-MM-DD HH:mm" string into a Date, or null when unreadable. */
export function parseDateTime(value) {
  if (value === null || value === undefined || value === '') return null
  // Strings without a zone are local wall-clock times; the space form is not valid ISO in every engine.
  const date = new Date(typeof value === 'string' && LOCAL_STAMP.test(value) ? value.replace(' ', 'T') : value)
  return Number.isNaN(date.getTime()) ? null : date
}

/**
 * Turns an ISO timestamp (or a "YYYY-MM-DD HH:mm" string) into "YYYY-MM-DD HH:mm" in local time.
 * Returns an em dash for empty or unreadable input so a missing date never shows as 1970.
 */
export function formatDateTime(value) {
  const date = parseDateTime(value)
  if (!date) return '—'
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** "YYYY-MM-DD" in local time, or null when the value is unreadable. Used to group items by calendar day. */
export function localDayKey(value) {
  const date = parseDateTime(value)
  if (!date) return null
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** "Just now", "5 min ago", "3 hr ago", "2 days ago" for a timestamp in milliseconds. */
export function relativeTime(timestamp, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((now - timestamp) / 60000))
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hr ago`
  const days = Math.floor(hours / 24)
  return `${days} ${days === 1 ? 'day' : 'days'} ago`
}
