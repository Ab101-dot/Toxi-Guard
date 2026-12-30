import { formatPercent } from '../utils/analysis'
import { CATEGORY_LABELS, suggestedAction } from '../utils/categories'
import { LabelBadge, SeverityBadge } from './ui'

function barColor(score) {
  if (score >= 0.7) return 'bg-red-500'
  if (score >= 0.4) return 'bg-amber-500'
  return 'bg-slate-400'
}

export function CategoryBars({ categories }) {
  if (!categories) {
    return <p className="text-sm text-slate-500">Category scores unavailable</p>
  }

  // The Urdu and Roman Urdu models only decide toxic / not toxic.
  if (Object.keys(categories).every((key) => key === 'toxic')) {
    return <p className="text-sm text-slate-500">This language model does not score categories</p>
  }

  return (
    <ul className="category-bars space-y-2.5" aria-label="Category scores">
      {CATEGORY_LABELS.filter(({ key }) => key !== 'toxic' && key in categories).map(({ key, label }) => {
        const score = categories[key] ?? 0
        return (
          <li key={key} className="grid grid-cols-[7.5rem_1fr_3rem] items-center gap-3 text-sm">
            <span className="font-semibold text-slate-700">{label}</span>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
              <div className={`bar-fill h-full rounded-full ${barColor(score)}`} style={{ width: `${Math.round(score * 100)}%` }} />
            </div>
            <span className="text-right font-semibold tabular-nums text-slate-900">{formatPercent(score)}</span>
          </li>
        )
      })}
    </ul>
  )
}

export function PredictionResult({ prediction, compact = false }) {
  const { label, severity, toxicityScore, categories, model, processingMs, predictionId } = prediction

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <LabelBadge label={label} />
        <SeverityBadge severity={severity} />
        <span className="text-sm font-semibold text-slate-600">
          Score <span className="tabular-nums text-slate-950">{formatPercent(toxicityScore)}</span>
        </span>
      </div>

      {compact ? null : (
        <>
          <CategoryBars categories={categories} />
          <dl className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Model</dt>
              <dd className="mt-1 font-semibold text-slate-900">
                {model.name}
                {model.version ? <span className="text-slate-500"> v{model.version}</span> : null}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Processing</dt>
              <dd className="mt-1 font-semibold tabular-nums text-slate-900">
                {processingMs === null || processingMs === undefined ? '—' : `${processingMs} ms`}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Prediction ID</dt>
              <dd className="mt-1 break-all font-mono text-xs font-semibold text-slate-900">{predictionId}</dd>
            </div>
          </dl>
        </>
      )}

      <p className="text-sm leading-6 text-slate-700">
        <span className="font-bold text-slate-900">Suggested action: </span>
        {suggestedAction(prediction)}
      </p>
    </div>
  )
}
