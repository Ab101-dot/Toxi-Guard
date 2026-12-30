import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { UNAUTHORIZED_EVENT, getHealth, getModels, isMockOffline, login, setMockOffline, updateAlertStatus } from '../api'
import { setMockDelay } from '../mockApi'
import { loadSession, saveSession } from '../session'

const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
}

setMockDelay(0)

describe('mock offline flag', () => {
  beforeEach(() => store.clear())

  it('makes data calls reject with NETWORK while offline', async () => {
    setMockOffline(true)
    expect(isMockOffline()).toBe(true)
    await expect(getHealth()).rejects.toMatchObject({ code: 'NETWORK' })
    await expect(getModels()).rejects.toMatchObject({ code: 'NETWORK' })
  })

  it('still lets login through while offline', async () => {
    setMockOffline(true)
    const session = await login('admin@toxiguard.demo', 'password')
    expect(session.user.role).toBe('Admin')
  })

  it('restores normal behaviour when switched off', async () => {
    setMockOffline(true)
    setMockOffline(false)
    expect(isMockOffline()).toBe(false)
    await expect(getHealth()).resolves.toMatchObject({ online: true })
    await expect(getModels()).resolves.toHaveLength(4)
  })
})

describe('live mode', () => {
  beforeEach(() => {
    store.clear()
    // The tests run in Node, which has no window; an EventTarget stands in for it.
    vi.stubGlobal('window', new EventTarget())
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  const respond = (status, body) =>
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })))

  it('shows "Invalid credentials" for a login 401 without a detail', async () => {
    vi.stubEnv('VITE_USE_MOCK', 'false')
    respond(401, {})
    await expect(login('a@b.c', 'wrong')).rejects.toMatchObject({ code: 'UNAUTHORIZED', message: 'Invalid credentials' })
  })

  it('keeps the server detail for a login 401 that has one', async () => {
    vi.stubEnv('VITE_USE_MOCK', 'false')
    respond(401, { detail: 'Account locked' })
    await expect(login('a@b.c', 'wrong')).rejects.toMatchObject({ message: 'Account locked' })
  })

  it('clears the session and announces a 401 from any other call', async () => {
    vi.stubEnv('VITE_USE_MOCK', 'false')
    saveSession({ token: 't', user: { id: 'U', name: 'N', role: 'Admin' } }, 'live')
    respond(401, {})
    const heard = vi.fn()
    window.addEventListener(UNAUTHORIZED_EVENT, heard)
    await expect(getModels()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    window.removeEventListener(UNAUTHORIZED_EVENT, heard)
    expect(heard).toHaveBeenCalledTimes(1)
    expect(loadSession('live')).toBeNull()
  })

  it('does not announce a failed login as an expired session', async () => {
    vi.stubEnv('VITE_USE_MOCK', 'false')
    respond(401, {})
    const heard = vi.fn()
    window.addEventListener(UNAUTHORIZED_EVENT, heard)
    await expect(login('a@b.c', 'wrong')).rejects.toBeDefined()
    window.removeEventListener(UNAUTHORIZED_EVENT, heard)
    expect(heard).not.toHaveBeenCalled()
  })

  it('routes alert resolution to PATCH /alerts/{id}', async () => {
    vi.stubEnv('VITE_USE_MOCK', 'false')
    respond(200, { id: 'ALT-501', status: 'Resolved' })
    await expect(updateAlertStatus('ALT-501', 'Resolved')).resolves.toEqual({ id: 'ALT-501', status: 'Resolved' })
    const [url, init] = fetch.mock.calls[0]
    expect(url).toMatch(/\/alerts\/ALT-501$/)
    expect(init.method).toBe('PATCH')
  })
})

describe('mock alert resolution', () => {
  it('resolves without a network call', async () => {
    await expect(updateAlertStatus('ALT-501')).resolves.toEqual({ id: 'ALT-501', status: 'Resolved' })
  })
})
