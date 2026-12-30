/** True when the viewer asked for less motion. Charts use it to skip their draw-in animation. */
export function prefersReducedMotion() {
  try {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

/** Scrolls a node into view only when it sits below the fold, so the result of an action is not missed on a phone. */
export function revealIfBelowFold(node) {
  if (!node || typeof window === 'undefined') return
  const { top } = node.getBoundingClientRect()
  if (top <= window.innerHeight * 0.6 && top >= 0) return
  node.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
}
