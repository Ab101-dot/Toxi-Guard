import { X } from 'lucide-react'
import { useId, useRef } from 'react'
import { useModal } from '../../hooks/useModal'
import { CATEGORY_LABELS } from '../../utils/categories'
import { MODEL_PROFILES, SHARED_FACTS } from '../../utils/modelProfiles'

const pct = (value) => (typeof value === 'number' ? `${(value * 100).toFixed(1)}%` : '—')

function Facts({ title, rows }) {
  return (
    <section className="mt-5">
      <h3 className="text-sm font-extrabold text-slate-950">{title}</h3>
      <dl className="mt-2 divide-y divide-slate-100">
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-1 py-2 text-sm sm:grid-cols-[11rem_1fr] sm:gap-3">
            <dt className="font-semibold text-slate-500">{label}</dt>
            <dd className="text-slate-800">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** Popup with a model's real identity and measured scores. */
export function ModelDetails({ model, metrics, onClose }) {
  const panelRef = useRef(null)
  const titleId = useId()
  useModal(Boolean(model), panelRef, onClose)

  if (!model) return null
  const profile = MODEL_PROFILES[model.id]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="drawer-scrim absolute inset-0 bg-slate-950/45" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl outline-none sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-2xl font-extrabold text-slate-950">{model.name}</h2>
            <p className="mt-1 text-sm text-slate-600">{profile.tagline}</p>
          </div>
          <button type="button" className="ghost-button shrink-0 px-2.5!" onClick={onClose} aria-label="Close">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <Facts
          title="Actual model"
          rows={[
            ['Name in the backend', profile.apiName],
            ['Algorithm', profile.algorithm],
            ['Regularisation', profile.setting],
            ['Toxic threshold', profile.threshold],
            ['Library', [model.type, model.version && `version ${model.version}`].filter(Boolean).join(', ')],
            ['Saved file', profile.file],
          ]}
        />
        <Facts title="Features and training" rows={SHARED_FACTS} />
        {metrics?.byLanguage ? (
          <Facts
            title="Test results"
            rows={Object.entries(metrics.byLanguage).map(([language, scores]) => [
              language,
              `Accuracy ${pct(scores.accuracy)}, F1 ${pct(scores.f1)}`,
            ])}
          />
        ) : null}
        {metrics?.perLabel ? (
          <Facts title="F1 by category (English test)" rows={CATEGORY_LABELS.map(({ key, label }) => [label, pct(metrics.perLabel[key])])} />
        ) : null}
      </div>
    </div>
  )
}
