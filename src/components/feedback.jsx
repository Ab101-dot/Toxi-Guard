import { AlertTriangle, RefreshCw } from 'lucide-react'

export function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50/70 p-8 text-center">
      <AlertTriangle className="mx-auto h-10 w-10 text-red-500" aria-hidden="true" />
      <h3 className="mt-4 text-lg font-bold text-slate-900">{title}</h3>
      {message ? <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">{message}</p> : null}
      {onRetry ? (
        <button type="button" className="secondary-button mt-5" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Try again
        </button>
      ) : null}
    </div>
  )
}

export function Skeleton({ className = '' }) {
  return <div aria-hidden="true" className={`skeleton rounded-lg ${className}`} />
}

export function FieldError({ id, message }) {
  if (!message) return null
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs font-semibold text-red-700">
      {message}
    </p>
  )
}
