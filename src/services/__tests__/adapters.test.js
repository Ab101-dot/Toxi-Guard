import { describe, expect, it } from 'vitest'
import { normalizeRole, toHistoryPage, toPrediction, toSession } from '../adapters'

const raw = {
  prediction_id: 'PRD-1', label: 'Toxic', toxicity_score: 0.91, severity: 'High',
  categories: { toxic: 0.91, severe_toxic: 0.4, obscene: 0.1, threat: 0.05, insult: 0.7, identity_hate: 0.02 },
  model: { id: 'svm-tfidf', name: 'SVM (TF-IDF)', version: '1.0.0' }, processing_ms: 210, created_at: '2026-10-31T10:00:00Z',
}

describe('toPrediction', () => {
  it('maps snake_case to camelCase', () => {
    expect(toPrediction(raw)).toEqual({
      predictionId: 'PRD-1', label: 'Toxic', toxicityScore: 0.91, severity: 'High',
      categories: raw.categories, model: { id: 'svm-tfidf', name: 'SVM (TF-IDF)', version: '1.0.0' },
      processingMs: 210, createdAt: '2026-10-31T10:00:00Z',
    })
  })
  it('clamps scores and tolerates missing optional fields', () => {
    const p = toPrediction({ prediction_id: 'P', label: 'Non-Toxic', toxicity_score: 1.4, severity: 'Low', model_id: 'lstm' })
    expect(p.toxicityScore).toBe(1)
    expect(p.categories).toBeNull()
    expect(p.model).toEqual({ id: 'lstm', name: 'Unknown model', version: '' })
    expect(p.processingMs).toBeNull()
  })
})

describe('toHistoryPage', () => {
  it('computes total pages, minimum 1', () => {
    expect(toHistoryPage({ items: [], page: 1, page_size: 10, total: 0 }).totalPages).toBe(1)
    expect(toHistoryPage({ items: [], page: 2, page_size: 10, total: 21 }).totalPages).toBe(3)
  })
})

describe('role normalisation', () => {
  it('matches the known roles case-insensitively', () => {
    expect(normalizeRole('admin')).toBe('Admin')
    expect(normalizeRole(' MODERATOR ')).toBe('Moderator')
    expect(normalizeRole('user')).toBe('User')
  })
  it('leaves unknown or missing roles alone so validation can reject them', () => {
    expect(normalizeRole('owner')).toBe('owner')
    expect(normalizeRole(undefined)).toBeUndefined()
  })
  it('is applied by toSession', () => {
    expect(toSession({ token: 't', user: { id: 'U', name: 'N', role: 'admin' } }).user.role).toBe('Admin')
  })
})

describe('toSession', () => {
  it('maps token and user', () => {
    expect(toSession({ token: 't', user: { id: 'U', name: 'N', email: 'e', role: 'Admin' } }))
      .toEqual({ token: 't', user: { id: 'U', name: 'N', email: 'e', role: 'Admin' } })
  })
})
