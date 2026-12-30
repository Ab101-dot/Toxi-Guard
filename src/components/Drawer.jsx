import { X } from 'lucide-react'
import { useId, useRef } from 'react'
import { useModal } from '../hooks/useModal'

export function Drawer({ open, title, onClose, children }) {
  const panelRef = useRef(null)
  const titleId = useId()

  useModal(open, panelRef, onClose)

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="drawer-scrim absolute inset-0 bg-slate-950/45" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="drawer-panel relative flex h-full w-full max-w-xl flex-col bg-white shadow-2xl outline-none"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <h2 id={titleId} className="min-w-0 text-xl font-extrabold text-slate-950 [overflow-wrap:anywhere]">
            {title}
          </h2>
          <button type="button" className="ghost-button -mr-2 px-2.5!" onClick={onClose} aria-label="Close">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  )
}
