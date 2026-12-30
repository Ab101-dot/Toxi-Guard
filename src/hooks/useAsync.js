import { useCallback, useEffect, useState } from 'react'

const sameDeps = (a, b) => a.length === b.length && a.every((value, i) => Object.is(value, b[i]))

/**
 * Runs asyncFn({ signal }) on mount and whenever deps change.
 * Aborts the previous run, ignores late results, and exposes reload().
 * Previous data is kept while a new request is loading.
 */
export function useAsync(asyncFn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const [nonce, setNonce] = useState(0)
  const [seenDeps, setSeenDeps] = useState(deps)

  // Flag loading in the same render that sees new deps, so no stale frame shows "loaded".
  if (!sameDeps(seenDeps, deps)) {
    setSeenDeps(deps)
    setState((current) => ({ ...current, error: null, loading: true }))
  }

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    new Promise((resolve) => resolve(asyncFn({ signal: controller.signal }))).then(
      (data) => {
        if (active) setState({ data, error: null, loading: false })
      },
      (error) => {
        if (active) setState((current) => ({ ...current, error, loading: false }))
      },
    )

    return () => {
      active = false
      controller.abort()
    }
    // asyncFn is intentionally excluded: callers pass a fresh closure each render and control reruns via deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce])

  const reload = useCallback(() => {
    setState((current) => ({ ...current, error: null, loading: true }))
    setNonce((n) => n + 1)
  }, [])

  return { ...state, reload }
}
