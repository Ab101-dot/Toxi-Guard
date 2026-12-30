export class ApiError extends Error {
  constructor({ status = 0, code = 'UNKNOWN', message, fieldErrors = {} } = {}) {
    super(message ?? DEFAULT_MESSAGES[code] ?? DEFAULT_MESSAGES.UNKNOWN)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

export const DEFAULT_MESSAGES = {
  NETWORK: 'Cannot reach the server. Check your connection and try again.',
  TIMEOUT: 'The request took too long. Please try again.',
  BAD_REQUEST: 'The request could not be processed.',
  UNAUTHORIZED: 'Your session has expired. Please sign in again.',
  FORBIDDEN: 'You do not have permission to do that.',
  NOT_FOUND: 'We could not find what you asked for.',
  FILE_TOO_LARGE: 'File is larger than 10 MB.',
  UNSUPPORTED_FILE: 'Only PDF, DOCX and JPEG files are supported.',
  VALIDATION: 'Some fields need your attention.',
  RATE_LIMITED: 'Too many requests. Please wait a moment and try again.',
  SERVER: 'The server ran into a problem. Please try again shortly.',
  UNKNOWN: 'Something went wrong. Please try again.',
}

const STATUS_CODES = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  413: 'FILE_TOO_LARGE',
  415: 'UNSUPPORTED_FILE',
  422: 'VALIDATION',
  429: 'RATE_LIMITED',
}

export function codeForStatus(status) {
  if (STATUS_CODES[status]) return STATUS_CODES[status]
  if (status >= 500) return 'SERVER'
  return 'UNKNOWN'
}

export function errorFromBody(status, body) {
  const code = codeForStatus(status)
  const detail = body?.detail
  const fieldErrors = {}
  let message = DEFAULT_MESSAGES[code]

  if (Array.isArray(detail)) {
    for (const item of detail) {
      const key = Array.isArray(item?.loc) ? item.loc[item.loc.length - 1] : null
      if (key !== null && key !== undefined && item?.msg) fieldErrors[String(key)] = item.msg
    }
  } else if (typeof detail === 'string' && detail.trim()) {
    message = detail
  }

  return new ApiError({ status, code, message, fieldErrors })
}

export function errorFromException(err) {
  if (err instanceof ApiError) return err
  if (err?.name === 'AbortError' || err?.name === 'TimeoutError') {
    return new ApiError({ code: 'TIMEOUT', message: DEFAULT_MESSAGES.TIMEOUT })
  }
  if (err instanceof TypeError) {
    return new ApiError({ code: 'NETWORK', message: DEFAULT_MESSAGES.NETWORK })
  }
  return new ApiError({ code: 'UNKNOWN', message: DEFAULT_MESSAGES.UNKNOWN })
}

export function friendlyMessage(error) {
  return error instanceof ApiError ? error.message : DEFAULT_MESSAGES.UNKNOWN
}
