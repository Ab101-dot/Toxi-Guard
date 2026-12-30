import { useCallback, useEffect, useRef, useState } from 'react'
import { getHealth } from '../services/api'

const POLL_MS = 30_000

/**
 * Polls getHealth() every 30 s and whenever the window regains focus.
 * check() resolves to { ok, health, error } so callers can report the result.
 */
export function useHealth() {
  const [state, setState] = useState({ health: null, error: null, checking: true, lastCheckedAt: null })
  const latest = useRef(0)
  const alive = useRef(true)

  const check = useCallback(async () => {
    const run = ++latest.current
    setState((current) => ({ ...current, checking: true }))
    try {
      const health = await getHealth()
      if (alive.current && run === latest.current) {
        setState({ health, error: null, checking: false, lastCheckedAt: new Date() })
      }
      return { ok: Boolean(health?.online), health, error: null }
    } catch (error) {
      if (alive.current && run === latest.current) {
        setState({ health: null, error, checking: false, lastCheckedAt: new Date() })
      }
      return { ok: false, health: null, error }
    }
  }, [])

  useEffect(() => {
    alive.current = true
    // Deferred so the first check does not set state synchronously inside the effect.
    const first = window.setTimeout(check, 0)
    const interval = window.setInterval(check, POLL_MS)
    window.addEventListener('focus', check)

    return () => {
      alive.current = false
      window.clearTimeout(first)
      window.clearInterval(interval)
      window.removeEventListener('focus', check)
    }
  }, [check])

  return { ...state, check }
}
