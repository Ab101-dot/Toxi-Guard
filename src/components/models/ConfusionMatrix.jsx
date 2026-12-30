const number = (value) => (value ?? 0).toLocaleString('en-US')

function Cell({ label, value, good }) {
  return (
    <div
      className={`rounded-lg border p-2.5 text-center sm:p-4 ${
        good ? 'border-emerald-200 bg-emerald-50/70' : 'border-red-200 bg-red-50/60'
      }`}
    >
      <p className="text-xl font-extrabold tabular-nums sm:text-2xl text-slate-950">{number(value)}</p>
      <p className="mt-1 text-xs font-semibold text-slate-600">{label}</p>
    </div>
  )
}

/** 2x2 confusion matrix. Rows = actual class, columns = predicted class. */
export function ConfusionMatrix({ confusion }) {
  const { tp, fp, tn, fn } = confusion
  return (
    <div
      role="table"
      aria-label="Confusion matrix"
      className="grid max-w-xl grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] items-stretch gap-1.5 sm:gap-2"
    >
      <div role="row" className="contents">
        <div role="columnheader" aria-label="Actual class" />
        <div role="columnheader" className="pb-1 text-center text-xs font-bold uppercase tracking-wide text-slate-500">
          Predicted toxic
        </div>
        <div role="columnheader" className="pb-1 text-center text-xs font-bold uppercase tracking-wide text-slate-500">
          Predicted non-toxic
        </div>
      </div>
      <div role="row" className="contents">
        <div role="rowheader" className="flex w-16 items-center break-words sm:w-20 text-xs font-bold uppercase tracking-wide text-slate-500">
          Actual toxic
        </div>
        <div role="cell"><Cell label="True positives" value={tp} good /></div>
        <div role="cell"><Cell label="False negatives" value={fn} /></div>
      </div>
      <div role="row" className="contents">
        <div role="rowheader" className="flex w-16 items-center break-words sm:w-20 text-xs font-bold uppercase tracking-wide text-slate-500">
          Actual non-toxic
        </div>
        <div role="cell"><Cell label="False positives" value={fp} /></div>
        <div role="cell"><Cell label="True negatives" value={tn} good /></div>
      </div>
    </div>
  )
}
