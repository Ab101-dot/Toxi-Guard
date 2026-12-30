// Single source of truth for mock vs live. Kept free of imports so session.js and api.js can both use it.
export function isMockMode() {
  return import.meta.env?.VITE_USE_MOCK !== 'false'
}

export function currentMode() {
  return isMockMode() ? 'mock' : 'live'
}
