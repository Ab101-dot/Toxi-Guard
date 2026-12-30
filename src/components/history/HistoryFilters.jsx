import { useId, useState } from 'react'
import { ChevronDown, Search, X } from 'lucide-react'
import { LABEL_OPTIONS, SEVERITY_OPTIONS, SOURCE_OPTIONS } from './options'

function SelectField({ id, label, value, options, onChange }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">
        {label}
      </label>
      <select id={id} className="field-control min-h-11 w-full px-3 py-2.5 sm:min-h-0" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}

function DateField({ id, label, value, onChange, describedBy, className }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">
        {label}
      </label>
      <input
        id={id}
        type="date"
        className="field-control min-h-11 w-full px-3 py-2.5 sm:min-h-0"
        value={value}
        aria-describedby={describedBy}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

/**
 * Controlled filter row. `values.q` is the live (not yet debounced) search text;
 * the page owns debouncing and URL sync.
 */
export function HistoryFilters({ values, hasFilters, rangeError, onSearchChange, onChange, onReset }) {
  // On phones the five filters fold away behind a button so the results are not pushed off screen.
  const [open, setOpen] = useState(hasFilters)
  const panelId = useId()
  const activeCount = ['label', 'severity', 'source', 'from', 'to'].filter((key) => values[key]).length

  return (
    <div className="premium-panel p-4" role="search" aria-label="Filter prediction history">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <div className="col-span-full">
          <label htmlFor="history-search" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">
            Search
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              id="history-search"
              type="search"
              className="field-control min-h-11 w-full py-2.5 pl-9 pr-3 sm:min-h-0"
              placeholder="Search text, file name or ID"
              value={values.q}
              onChange={(e) => onSearchChange(e.target.value)}
            />
          </div>
        </div>
        {/* Phones only. The wrapper does the hiding: .secondary-button's own display beats sm:hidden. */}
        <div className="sm:hidden">
          <button
            type="button"
            className="secondary-button min-h-11 w-full justify-between"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((current) => !current)}
          >
            <span>
              Filters{activeCount ? <span className="ml-2 rounded-full bg-blue-700 px-2 py-0.5 text-xs text-white">{activeCount}</span> : null}
            </span>
            <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        </div>
        <div id={panelId} className={`${open ? 'grid' : 'hidden'} gap-3 sm:contents`}>
        <DateField className="order-last sm:order-none" id="history-to" label="To" value={values.to} onChange={(v) => onChange('to', v)} describedBy={rangeError ? 'history-range-error' : undefined} />
        <SelectField id="history-label" label="Label" value={values.label} options={LABEL_OPTIONS} onChange={(v) => onChange('label', v)} />
        <SelectField id="history-severity" label="Severity" value={values.severity} options={SEVERITY_OPTIONS} onChange={(v) => onChange('severity', v)} />
        <SelectField id="history-source" label="Source" value={values.source} options={SOURCE_OPTIONS} onChange={(v) => onChange('source', v)} />
        <DateField id="history-from" label="From" value={values.from} onChange={(v) => onChange('from', v)} describedBy={rangeError ? 'history-range-error' : undefined} />
        </div>
      </div>

      {rangeError ? (
        <p id="history-range-error" role="alert" className="mt-3 text-xs font-semibold text-red-700">
          {rangeError}
        </p>
      ) : null}

      {hasFilters ? (
        <div className="mt-3 flex justify-end">
          <button type="button" className="ghost-button min-h-11 sm:min-h-0" onClick={onReset}>
            <X className="h-4 w-4" aria-hidden="true" />
            Reset filters
          </button>
        </div>
      ) : null}
    </div>
  )
}
