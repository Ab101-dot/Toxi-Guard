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
