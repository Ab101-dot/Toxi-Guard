import { ROLES } from '../utils/roles'
import { currentMode } from './mode'

const SESSION_KEY = 'toxiguard-session'
const LEGACY_KEY = 'toxiguard-user'

const storage = () => {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

const present = (value) => value !== null && value !== undefined && String(value).trim() !== ''

/** A session is usable only with a token, a user id and name, and one of the three known roles. */
export function isValidSession(session) {
  const user = session?.user
  return (
    typeof session?.token === 'string' &&
    session.token.trim() !== '' &&
    present(user?.id) &&
    present(user?.name) &&
    ROLES.includes(user?.role)
  )
}

/** Drops sessions that are invalid or were saved under the other mode (mock token against a live backend, or the reverse). */
export function loadSession(mode = currentMode()) {
  const store = storage()
  if (!store) return null

  try {
    store.removeItem(LEGACY_KEY)
    const raw = store.getItem(SESSION_KEY)
    if (!raw) return null
    const session = JSON.parse(raw)
    if (!isValidSession(session) || session.mode !== mode) return null
    if (Number.isFinite(session.refreshExpiresAt) && Date.now() >= session.refreshExpiresAt) return null
    return session
  } catch {
    return null
  }
}

export function saveSession(session, mode = currentMode()) {
  try {
    storage()?.setItem(SESSION_KEY, JSON.stringify({ ...session, mode }))
  } catch {
    // Storage can be full or blocked; the session then lasts until reload.
  }
}

export function clearSession() {
  try {
    storage()?.removeItem(SESSION_KEY)
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}

export function getSessionToken() {
  return loadSession()?.token ?? null
}

/** True once the refresh token has run out, so the session cannot be renewed any more. */
export function isSessionExpired(now = Date.now()) {
  const expiresAt = loadSession()?.refreshExpiresAt
  return Number.isFinite(expiresAt) && now >= expiresAt
}

const SETTINGS_KEY = 'toxiguard-settings'
const SETTINGS_LANGUAGES = ['English', 'Roman Urdu', 'Urdu']

const isPercent = (value) => Number.isFinite(value) && value >= 0 && value <= 100

/**
 * Merges saved settings over the defaults, keeping only values that make sense.
 * Anything missing or invalid falls back to the default, so a damaged save never breaks the app.
 */
export function sanitizeSettings(raw, defaults) {
  const saved = raw && typeof raw === 'object' ? raw : {}
  const next = { ...defaults }

  if (isPercent(saved.highSeverityThreshold) && isPercent(saved.mediumSeverityThreshold) && saved.mediumSeverityThreshold < saved.highSeverityThreshold) {
    next.highSeverityThreshold = saved.highSeverityThreshold
    next.mediumSeverityThreshold = saved.mediumSeverityThreshold
  }
  if (typeof saved.inAppNotifications === 'boolean') next.inAppNotifications = saved.inAppNotifications
  if (typeof saved.modelPreference === 'string' && saved.modelPreference.trim() !== '') next.modelPreference = saved.modelPreference
  if (Array.isArray(saved.languageSupport)) {
    const languages = SETTINGS_LANGUAGES.filter((language) => saved.languageSupport.includes(language))
    if (languages.length > 0) next.languageSupport = languages
  }
  return next
}

export function loadSettings(defaults) {
  try {
    const raw = storage()?.getItem(SETTINGS_KEY)
    return sanitizeSettings(raw ? JSON.parse(raw) : null, defaults)
  } catch {
    return { ...defaults }
  }
}

export function saveSettings(settings) {
  try {
    storage()?.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    // Settings then last until the page is reloaded.
  }
}
