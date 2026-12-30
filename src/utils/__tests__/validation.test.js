import { describe, expect, it } from 'vitest'
import { fileSourceType, highFloor, mediumCeiling, validateCommentText, validateSettings, validateUploadFile, TEXT_MAX } from '../validation'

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

describe('validateSettings', () => {
  const good = { highSeverityThreshold: 85, mediumSeverityThreshold: 60, languageSupport: ['English', 'Roman Urdu'] }
  it('accepts the defaults and one language', () => {
    expect(validateSettings(good)).toEqual({})
    expect(validateSettings({ ...good, languageSupport: ['Roman Urdu'] })).toEqual({})
  })
  it('rejects medium at or above high', () => {
    expect(validateSettings({ ...good, highSeverityThreshold: 70, mediumSeverityThreshold: 84 }).thresholds).toMatch(/lower than High/)
    expect(validateSettings({ ...good, highSeverityThreshold: 80, mediumSeverityThreshold: 80 }).thresholds).toMatch(/lower than High/)
  })
  it('rejects out-of-range and missing thresholds', () => {
    expect(validateSettings({ ...good, highSeverityThreshold: 99 }).thresholds).toMatch(/High must be between/)
    expect(validateSettings({ ...good, mediumSeverityThreshold: 30 }).thresholds).toMatch(/Medium must be between/)
    expect(validateSettings({ ...good, highSeverityThreshold: undefined }).thresholds).toBeDefined()
  })
  it('requires at least one known language', () => {
    expect(validateSettings({ ...good, languageSupport: [] }).languages).toMatch(/at least one language/)
    expect(validateSettings({ ...good, languageSupport: ['Klingon'] }).languages).toBeDefined()
    expect(validateSettings({ ...good, languageSupport: undefined }).languages).toBeDefined()
  })
  it('keeps the sliders inside each other', () => {
    expect(mediumCeiling(85)).toBe(84)
    expect(mediumCeiling(70)).toBe(69)
    expect(highFloor(60)).toBe(70)
    expect(highFloor(84)).toBe(85)
  })
})
