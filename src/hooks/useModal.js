import { useEffect, useRef } from 'react'

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Modal behaviour for a panel: while `active`, focus moves into the panel, Tab stays inside it,
 * Escape calls onClose, the page behind cannot scroll, and focus goes back where it was on close.
 * The panel element needs tabIndex={-1} so it can take focus when it has no focusable child.
 * `lockScroll` can be turned off for panels that are only modal on small screens.
 * `skipRestore` is an optional ref; when its value is true on close, focus is not sent back.
 */
export function useModal(active, panelRef, onClose, { lockScroll = true, initialFocus, skipRestore } = {}) {
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    if (!active) return undefined

    const previouslyFocused = document.activeElement
    const previousOverflow = document.body.style.overflow
    if (lockScroll) document.body.style.overflow = 'hidden'
    const initial = initialFocus?.current ?? panelRef.current
    initial?.focus()

    const onKeyDown = (event) => {
      const panel = panelRef.current
      if (event.key === 'Escape') {
        event.stopPropagation()
        onCloseRef.current?.()
        return
      }
      if (event.key !== 'Tab' || !panel) return
      const items = [...panel.querySelectorAll(FOCUSABLE)].filter((item) => item.getClientRects().length > 0)
      if (items.length === 0) {
        event.preventDefault()
        panel.focus()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const current = document.activeElement
      if (event.shiftKey && (current === first || current === panel || !panel.contains(current))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (current === last || !panel.contains(current))) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      // skipRestore is a ref the owner sets when something else (a new page heading) is about to take focus.
      if (skipRestore?.current) {
        skipRestore.current = false
      } else if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
        previouslyFocused.focus()
      }
    }
    // initialFocus and panelRef are refs; only the active flag and scroll lock should restart the effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, lockScroll])
}
