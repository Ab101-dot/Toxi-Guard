import { Compass } from 'lucide-react'
import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <Compass className="mx-auto h-12 w-12 text-slate-400" aria-hidden="true" />
      <p className="mt-6 text-sm font-bold uppercase tracking-[0.2em] text-cyan-700">Error 404</p>
      <h1 tabIndex={-1} className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 outline-none">Page not found</h1>
      <p className="mt-3 text-sm leading-6 text-slate-600">
        The page you're looking for doesn't exist or has moved.
      </p>
      <Link to="/dashboard" className="primary-button mt-6 inline-flex">
        Back to dashboard
      </Link>
    </div>
  )
}
