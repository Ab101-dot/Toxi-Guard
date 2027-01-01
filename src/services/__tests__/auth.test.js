import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { UNAUTHORIZED_EVENT, getModels, logout } from '../api'
import { isSessionExpired, loadSession, saveSession } from '../session'

const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
}
globalThis.window ??= new EventTarget()

const user = { id: 'USR-1', name: 'Test Person', email: 'p@example.com', role: 'User' }
const reply = (status, body) =>
  new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

// A fake server: only "new-access" is accepted, and /auth/refresh hands it out.
function server({ refreshStatus = 200 } = {}) {
  const fetch = vi.fn(async (url, init) => {
    if (url.endsWith('/auth/refresh')) {
      return reply(refreshStatus, { access_token: 'new-access', refresh_token: 'new-refresh', refresh_expires_in: 1800, user })
    }
    if (url.endsWith('/auth/logout')) return reply(204)
    return init.headers.Authorization === 'Bearer new-access' ? reply(200, []) : reply(401, {})
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

const refreshCalls = (fetch) => fetch.mock.calls.filter(([url]) => url.endsWith('/auth/refresh')).length

describe('token refresh', () => {
  beforeEach(() => {
    store.clear()
    vi.stubEnv('VITE_USE_MOCK', 'false')
    saveSession({ token: 'old-access', refreshToken: 'old-refresh', user }, 'live')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('renews an expired access token and repeats the call', async () => {
    const fetch = server()
    await expect(getModels()).resolves.toEqual([])
    expect(refreshCalls(fetch)).toBe(1)
    expect(loadSession('live')).toMatchObject({ token: 'new-access', refreshToken: 'new-refresh' })
  })

  it('refreshes once when several calls fail together', async () => {
    const fetch = server()
    await Promise.all([getModels(), getModels(), getModels()])
    expect(refreshCalls(fetch)).toBe(1)
  })

  it('signs out when the refresh token is rejected', async () => {
    server({ refreshStatus: 401 })
    const heard = vi.fn()
    window.addEventListener(UNAUTHORIZED_EVENT, heard)
    await expect(getModels()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    window.removeEventListener(UNAUTHORIZED_EVENT, heard)
    expect(heard).toHaveBeenCalledTimes(1)
    expect(loadSession('live')).toBeNull()
  })

  it('keeps the session when the refresh fails because of a server error', async () => {
    server({ refreshStatus: 500 })
    await expect(getModels()).rejects.toMatchObject({ code: 'SERVER' })
    expect(loadSession('live')).not.toBeNull()
  })

  it('sends the refresh token on logout', async () => {
    const fetch = server()
    await logout('old-refresh')
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ refresh_token: 'old-refresh' })
  })

  it('treats a session past its refresh lifetime as signed out', () => {
    saveSession({ token: 't', refreshToken: 'r', refreshExpiresAt: Date.now() - 1, user })
    expect(loadSession()).toBeNull()
    expect(isSessionExpired()).toBe(false)
  })
})
