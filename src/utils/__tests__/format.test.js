import { describe, expect, it } from 'vitest'
import { formatDateTime } from '../format'

describe('formatDateTime', () => {
  it('formats an ISO timestamp as local YYYY-MM-DD HH:mm', () => {
    const iso = '2026-11-01T07:12:33.123Z'
    const d = new Date(iso)
    const pad = (n) => String(n).padStart(2, '0')
    expect(formatDateTime(iso)).toBe(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`)
  })
  it('keeps local wall-clock strings as they are', () => {
    expect(formatDateTime('2026-06-11 10:30')).toBe('2026-06-11 10:30')
  })
  it('returns a dash for null, empty and invalid input', () => {
    expect(formatDateTime(null)).toBe('—')
    expect(formatDateTime(undefined)).toBe('—')
    expect(formatDateTime('')).toBe('—')
    expect(formatDateTime('not a date')).toBe('—')
  })
})
