import { useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import { ROLES, canAccess, firstAllowedPath } from '../utils/roles'

export function RequireRole({ role, path, onDenied, onInvalidRole, children }) {
  const knownRole = ROLES.includes(role)
  const allowed = canAccess(role, path)

  useEffect(() => {
    if (!knownRole) {
      onInvalidRole?.()
      return
    }
    if (!allowed) onDenied?.(path)
    // onDenied is a fresh closure each render; only a change in access should notify.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed, knownRole, path])

  // No known role: sign out (above) instead of redirecting, because /login sends signed-in users back here.
  if (!knownRole) return null
  if (!allowed) return <Navigate to={firstAllowedPath(role)} replace />
  return children
}
