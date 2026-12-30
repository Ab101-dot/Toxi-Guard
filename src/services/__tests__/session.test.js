import { beforeEach, describe, expect, it } from 'vitest'
import { clearSession, getSessionToken, isValidSession, loadSession, saveSession } from '../session'

const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
}

const user = (overrides = {}) => ({ id: 'U', name: 'Una User', role: 'Admin', ...overrides })
const good = (overrides = {}) => ({ token: 't', user: user(), ...overrides })

describe('isValidSession', () => {
  it('accepts a complete session', () => {
    expect(isValidSession(good())).toBe(true)
  })
  it('rejects a missing token, id, name or role', () => {
    expect(isValidSession(good({ token: '' }))).toBe(false)
    expect(isValidSession(good({ token: undefined }))).toBe(false)
    expect(isValidSession(good({ user: user({ id: undefined }) }))).toBe(false)
    expect(isValidSession(good({ user: user({ name: ' ' }) }))).toBe(false)
    expect(isValidSession(good({ user: user({ role: undefined }) }))).toBe(false)
    expect(isValidSession(null)).toBe(false)
    expect(isValidSession({})).toBe(false)
  })
  it('rejects roles outside the three known ones', () => {
    expect(isValidSession(good({ user: user({ role: 'admin' }) }))).toBe(false)
    expect(isValidSession(good({ user: user({ role: 'Owner' }) }))).toBe(false)
    expect(isValidSession(good({ user: user({ role: 'Moderator' }) }))).toBe(true)
  })
})

describe('session', () => {
  beforeEach(() => store.clear())
  it('round-trips a session and records the mode it was saved in', () => {
    saveSession(good())
    expect(loadSession()).toEqual({ ...good(), mode: 'mock' })
    expect(getSessionToken()).toBe('t')
  })
  it('drops a session saved under a different mode', () => {
    saveSession(good(), 'mock')
    expect(loadSession('live')).toBeNull()
    expect(loadSession('mock')).not.toBeNull()
    saveSession(good(), 'live')
    expect(loadSession('mock')).toBeNull()
    expect(loadSession('live')).not.toBeNull()
  })
  it('drops a saved session that has no mode (saved before modes existed)', () => {
    store.set('toxiguard-session', JSON.stringify(good()))
    expect(loadSession()).toBeNull()
  })
  it('drops a saved session without a user name', () => {
    store.set('toxiguard-session', JSON.stringify({ ...good({ user: { id: 'U', role: 'Admin' } }), mode: 'mock' }))
    expect(loadSession()).toBeNull()
  })
  it('returns null for corrupt JSON instead of throwing', () => {
    store.set('toxiguard-session', '{not json')
    expect(loadSession()).toBeNull()
  })
  it('ignores and removes the legacy key', () => {
    store.set('toxiguard-user', JSON.stringify({ id: 'USR-01' }))
    expect(loadSession()).toBeNull()
    expect(store.has('toxiguard-user')).toBe(false)
  })
  it('rejects sessions without a token or role', () => {
    store.set('toxiguard-session', JSON.stringify({ user: { id: 'U' } }))
    expect(loadSession()).toBeNull()
  })
  it('clears', () => {
    saveSession(good({ user: user({ role: 'User' }) }))
    clearSession()
    expect(loadSession()).toBeNull()
  })
})
