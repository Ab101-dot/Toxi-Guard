export const ROLES = ['Admin', 'Moderator', 'User']

const EVERYONE = ['Admin', 'Moderator', 'User']
const STAFF = ['Admin', 'Moderator']
const ADMIN_ONLY = ['Admin']

export const ROUTE_ROLES = {
  '/dashboard': EVERYONE,
  '/analyze': EVERYONE,
  '/history': EVERYONE,
  '/comments': STAFF,
  '/alerts': STAFF,
  '/reports': STAFF,
  '/logs': STAFF,
  '/settings': STAFF,
  '/users': ADMIN_ONLY,
  '/models': ADMIN_ONLY,
}

export function canAccess(role, path) {
  if (!ROLES.includes(role)) return false
  const allowed = ROUTE_ROLES[path]
  return allowed ? allowed.includes(role) : true
}

export function firstAllowedPath(role) {
  return ROLES.includes(role) ? '/dashboard' : '/login'
}
