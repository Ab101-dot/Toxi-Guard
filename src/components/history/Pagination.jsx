import { ChevronLeft, ChevronRight } from 'lucide-react'
import { PAGE_SIZES } from './options'

export function Pagination({ page, pageSize, total, totalPages, onPageChange, onPageSizeChange }) {
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, total)

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm font-semibold text-slate-600" aria-live="polite">
        Showing <span className="tabular-nums text-slate-950">{start}–{end}</span> of{' '}
        <span className="tabular-nums text-slate-950">{total}</span>
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-600">
          Rows per page
          <select
            className="field-control min-h-11 px-2.5 py-2 sm:min-h-0"
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="secondary-button min-h-11 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Previous
          </button>
          <span className="min-w-20 text-center text-sm font-semibold tabular-nums text-slate-600">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            className="secondary-button min-h-11 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Next
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </nav>
  )
}
