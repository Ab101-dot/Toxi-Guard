import { useMemo, useState } from 'react'
import { PageHeader } from '../components/ui'
import { formatDateTime } from '../utils/format'

const PAGE_SIZE = 25

export function LogsPage({ logs }) {
  const [visible, setVisible] = useState(PAGE_SIZE)
  // Newest first. Timestamps are "YYYY-MM-DD HH:mm", so they sort as text; the sort is stable for events in the same minute.
  const sorted = useMemo(() => [...logs].sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp))), [logs])
  const shown = sorted.slice(0, visible)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Logs"
        sampleData
        description="A timeline of submissions, predictions, alerts, reports and account changes, newest first."
      />

      <div className="premium-panel p-5">
        {sorted.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No activity yet. Actions in the app will be recorded here.</p>
        ) : (
          <ol className="space-y-5">
            {shown.map((log, index) => (
              <li key={log.id} className="relative flex min-w-0 gap-4">
                {index !== shown.length - 1 ? (
                  <span className="absolute left-[0.4375rem] top-5 -bottom-5 w-px bg-slate-200" aria-hidden="true"></span>
                ) : null}
                <span className="relative mt-1 h-3.5 w-3.5 shrink-0 rounded-full bg-cyan-500 ring-4 ring-cyan-100" aria-hidden="true"></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="text-sm font-bold text-slate-950">{log.type}</p>
                    <span className="text-xs font-semibold text-slate-500">{log.actor}</span>
                  </div>
                  <p className="mt-1.5 break-words text-sm font-medium leading-6 text-slate-700 [overflow-wrap:anywhere]">{log.message}</p>
                  <p className="mt-1.5 text-xs font-medium text-slate-500">{formatDateTime(log.timestamp)}</p>
                </div>
              </li>
            ))}
          </ol>
        )}

        {sorted.length > visible ? (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <p className="text-sm font-semibold text-slate-600">
              Showing <span className="tabular-nums text-slate-950">{shown.length}</span> of{' '}
              <span className="tabular-nums text-slate-950">{sorted.length}</span> events
            </p>
            <button type="button" className="secondary-button min-h-11 sm:min-h-0" onClick={() => setVisible((count) => count + PAGE_SIZE)}>
              Show more
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
