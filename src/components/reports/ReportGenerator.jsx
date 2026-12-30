import { FileBarChart2, Loader2 } from 'lucide-react'
import { useId, useState } from 'react'
import { FieldError } from '../feedback'
import { generateReport } from '../../services/api'
import { friendlyMessage } from '../../services/errors'

const REPORT_TYPES = ['Summary', 'Analytics']

function toInputDate(date) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function defaultRange() {
  const to = new Date()
  const from = new Date()
  from.setDate(from.getDate() - 6)
  return { from: toInputDate(from), to: toInputDate(to) }
}

function validateRange({ from, to }) {
  if (!from || !to) return 'Choose both a start and an end date.'
  if (to < from) return 'The end date must be on or after the start date.'
  return null
}

/** Report type, date range and the "Generate report" action. Reports the created report via onGenerated. */
export function ReportGenerator({ onGenerated }) {
  const [type, setType] = useState(REPORT_TYPES[0])
  const [range, setRange] = useState(defaultRange)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const rangeId = useId()
  const rangeError = validateRange(range)

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (pending || rangeError) return
    setPending(true)
    setError('')
    try {
      const report = await generateReport({ type, from: range.from, to: range.to })
      onGenerated?.(report)
    } catch (err) {
      setError(friendlyMessage(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="premium-panel p-5" onSubmit={handleSubmit} noValidate>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end">
        <fieldset className="min-w-0">
          <legend className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">Report type</legend>
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            {REPORT_TYPES.map((option) => (
              <label key={option} className="cursor-pointer">
                <input
                  type="radio"
                  name="report-type"
                  value={option}
                  checked={type === option}
                  onChange={() => setType(option)}
                  className="peer sr-only"
                />
                <span className="flex min-h-11 items-center rounded-md px-4 py-2 text-sm font-bold sm:min-h-0 sm:block text-slate-600 transition-colors peer-checked:bg-white peer-checked:text-slate-950 peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue-600">
                  {option}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:max-w-md">
          {[
            ['from', 'From'],
            ['to', 'To'],
          ].map(([key, label]) => (
            <div key={key}>
              <label htmlFor={`report-${key}`} className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">
                {label}
              </label>
              <input
                id={`report-${key}`}
                type="date"
                className="field-control min-h-11 w-full px-3 py-2.5 sm:min-h-0"
                value={range[key]}
                aria-invalid={rangeError ? 'true' : undefined}
                aria-describedby={rangeError ? rangeId : undefined}
                onChange={(e) => setRange((current) => ({ ...current, [key]: e.target.value }))}
              />
            </div>
          ))}
        </div>

        <button type="submit" className="primary-button min-h-11 justify-center sm:min-h-0" disabled={pending || Boolean(rangeError)}>
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <FileBarChart2 className="h-4 w-4" aria-hidden="true" />
          )}
          {pending ? 'Generating...' : 'Generate report'}
        </button>
      </div>

      <FieldError id={rangeId} message={rangeError} />
      {error ? (
        <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
          {error}
        </p>
      ) : null}
    </form>
  )
}
