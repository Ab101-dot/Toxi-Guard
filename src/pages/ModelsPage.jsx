import { Info } from 'lucide-react'
import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ConfusionMatrix } from '../components/models/ConfusionMatrix'
import { ModelDetails } from '../components/models/ModelDetails'
import { ErrorState, Skeleton } from '../components/feedback'
import { ChartCard, EmptyState, PageHeader } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { getDatasetSummary, getModelMetrics, getModels, isMockMode } from '../services/api'
import { friendlyMessage } from '../services/errors'
import { MODEL_PROFILES } from '../utils/modelProfiles'
import { CATEGORY_LABELS } from '../utils/categories'
import { prefersReducedMotion } from '../utils/motion'

const MODEL_PALETTE = ['#22c55e', '#f59e0b', '#ef4444', '#0ea5e9', '#8b5cf6', '#14b8a6']

const pct = (value) => (typeof value === 'number' ? `${(value * 100).toFixed(1)}%` : '—')
const count = (value) => (value ?? 0).toLocaleString('en-US')

const METRIC_FIELDS = [
  ['accuracy', 'Accuracy'],
  ['precision', 'Precision'],
  ['recall', 'Recall'],
  ['f1', 'F1'],
]

/** Combines several useAsync results: first error wins, loading until all have data. */
function combine(...states) {
  const error = states.find((state) => state.data === null && state.error)?.error ?? null
  const loading = !error && states.some((state) => state.data === null)
  return { error, loading, ready: !error && !loading, retry: () => states.forEach((state) => state.error && state.reload()) }
}

function SectionSkeleton({ height = 'h-48' }) {
  return <Skeleton className={`w-full ${height}`} />
}

function SectionError({ title, error, onRetry }) {
  return <ErrorState title={title} message={friendlyMessage(error)} onRetry={onRetry} />
}

function ModelCard({ model, metrics, metricsState, onDetails }) {
  return (
    <article className="premium-panel flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-extrabold leading-snug text-slate-950">{model.name}</h3>
          <p className="mt-1 text-sm text-slate-500">
            {[model.type, model.version && `v${String(model.version).replace(/^v/i, '')}`].filter(Boolean).join(' · ')}
          </p>
        </div>
        {model.isDefault ? (
          <span className="inline-flex shrink-0 items-center rounded-full border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-bold leading-none text-blue-800">
            Default
          </span>
        ) : null}
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-4">
        {METRIC_FIELDS.map(([key, label]) => (
          <div key={key}>
            <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</dt>
            <dd className="mt-1 text-2xl font-extrabold tabular-nums text-slate-950">
              {metrics ? pct(metrics[key]) : metricsState.loading ? <Skeleton className="h-7 w-16" /> : '—'}
            </dd>
          </div>
        ))}
      </dl>
      {MODEL_PROFILES[model.id] ? (
        <div className="mt-auto pt-5">
          <button type="button" className="secondary-button w-full justify-center" onClick={() => onDetails(model.id)} aria-label={`Details of ${model.name}`}>
            Details
          </button>
        </div>
      ) : null}
    </article>
  )
}

function LanguageScores({ byLanguage, modelName }) {
  return (
    <ChartCard title="Scores by language" subtitle={`${modelName}: toxic vs non-toxic on test comments it never saw`}>
      <div className="overflow-x-auto" role="region" aria-label="Scores by language table" tabIndex={0}>
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200">
              {['Language', 'Test comments', ...METRIC_FIELDS.map(([, label]) => label)].map((heading, i) => (
                <th key={heading} scope="col" className={`px-2 py-2 text-xs font-extrabold uppercase tracking-wide text-slate-600 ${i ? 'text-right' : ''}`}>
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {Object.entries(byLanguage).map(([language, scores]) => (
              <tr key={language}>
                <th scope="row" className="px-2 py-2.5 font-semibold text-slate-800">{language}</th>
                <td className="px-2 py-2.5 text-right tabular-nums text-slate-600">{count(scores.test_size)}</td>
                {METRIC_FIELDS.map(([key]) => (
                  <td key={key} className="px-2 py-2.5 text-right font-bold tabular-nums text-slate-950">{pct(scores[key])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ChartCard>
  )
}

function DatasetCard({ state }) {
  const dataset = state.data
  return (
    <ChartCard title="Training dataset" subtitle={dataset?.name ?? 'Rows and label distribution'}>
      {state.error && !dataset ? (
        <SectionError title="Could not load dataset summary" error={state.error} onRetry={state.reload} />
      ) : !dataset ? (
        <SectionSkeleton height="h-56" />
      ) : (
        <div>
          <dl className="grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Total rows</dt>
              <dd className="mt-1 text-2xl font-extrabold tabular-nums text-slate-950">{count(dataset.rows)}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Clean rows</dt>
              <dd className="mt-1 text-2xl font-extrabold tabular-nums text-slate-950">{count(dataset.cleanRows)}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Clean share</dt>
              <dd className="mt-1 text-2xl font-extrabold tabular-nums text-slate-950">
                {dataset.rows ? pct(dataset.cleanRows / dataset.rows) : '—'}
              </dd>
            </div>
          </dl>

          <ul className="mt-6 space-y-3">
            {(() => {
              const max = Math.max(1, ...CATEGORY_LABELS.map(({ key }) => dataset.labelCounts[key] ?? 0))
              return CATEGORY_LABELS.map(({ key, label }) => {
                const value = dataset.labelCounts[key] ?? 0
                return (
                  <li key={key}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-semibold text-slate-800">{label}</span>
                      <span className="tabular-nums text-slate-600">
                        <span className="font-bold text-slate-950">{count(value)}</span>
                        {' · '}
                        {dataset.rows ? pct(value / dataset.rows) : '—'}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-cyan-500" style={{ width: `${(value / max) * 100}%` }} />
                    </div>
                  </li>
                )
              })
            })()}
          </ul>
          <p className="mt-4 text-xs text-slate-500">
            Comments can carry more than one label.{isMockMode() ? '' : ' Only the Toxic label exists for Urdu and Roman Urdu; the others are counted from English.'}
          </p>
        </div>
      )}
    </ChartCard>
  )
}

export function ModelsPage() {
  const modelsState = useAsync(() => getModels(), [])
  const metricsState = useAsync(() => getModelMetrics(), [])
  const datasetState = useAsync(() => getDatasetSummary(), [])
  const [pickedId, setPickedId] = useState('')
  const [detailsId, setDetailsId] = useState('')

  const models = modelsState.data ?? []
  const metricsByModel = Object.fromEntries((metricsState.data ?? []).map((entry) => [entry.modelId, entry]))
  const both = combine(modelsState, metricsState)
  const animate = !prefersReducedMotion()
  // When the server is unreachable every request fails; show one message with one retry instead of three panels.
  const everythingFailed = [modelsState, metricsState, datasetState].every((state) => state.data === null && state.error)
  const retryAll = () => [modelsState, metricsState, datasetState].forEach((state) => state.reload())

  const defaultModel = models.find((model) => model.isDefault) ?? models[0]
  const selectedId = models.some((model) => model.id === pickedId) ? pickedId : (defaultModel?.id ?? '')
  const selectedMetrics = metricsByModel[selectedId]

  const f1Data = models.map((model, i) => ({
    name: model.name,
    f1: metricsByModel[model.id]?.f1 ?? null,
    color: MODEL_PALETTE[i % MODEL_PALETTE.length],
  }))

  return (
    <div className="space-y-6">
      <PageHeader title="Models" description="Model versions, evaluation metrics and the training dataset." />

      {isMockMode() ? (
        <p className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-600">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          These are sample numbers for the demo. The training data is English only, so they say nothing about how well a model handles Roman Urdu.
        </p>
      ) : null}

      {everythingFailed ? (
        <SectionError title="Could not load model information" error={modelsState.error} onRetry={retryAll} />
      ) : (
      <>
      <section aria-labelledby="model-versions-heading">
        <h2 id="model-versions-heading" className="sr-only">Model versions</h2>
        {modelsState.data === null && modelsState.error ? (
          <SectionError title="Could not load models" error={modelsState.error} onRetry={modelsState.reload} />
        ) : modelsState.data === null ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="premium-panel p-5">
                <Skeleton className="h-6 w-28" />
                <Skeleton className="mt-2 h-4 w-20" />
                <Skeleton className="mt-5 h-16 w-full" />
              </div>
            ))}
          </div>
        ) : models.length === 0 ? (
          <EmptyState title="No models available" description="The backend has not registered any models yet." />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {models.map((model) => (
              <ModelCard key={model.id} model={model} metrics={metricsByModel[model.id]} metricsState={metricsState} onDetails={setDetailsId} />
            ))}
          </div>
        )}
      </section>

      {!both.ready && !both.error ? (
        <SectionSkeleton height="h-72" />
      ) : both.error ? (
        <SectionError title="Could not load evaluation metrics" error={both.error} onRetry={both.retry} />
      ) : models.length > 0 ? (
        <>
          <section className="grid gap-5 xl:grid-cols-2">
            <ChartCard title="F1 by model" subtitle="Overall F1 score on the held-out test split">
              <div
                className="h-72"
                role="img"
                aria-label={`Bar chart of F1 score per model: ${f1Data.map((item) => `${item.name} ${pct(item.f1)}`).join(', ')}.`}
              >
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                  <BarChart data={f1Data} layout="vertical" margin={{ left: 8, right: 16 }}>
                    <CartesianGrid stroke="#e2e8f0" horizontal={false} />
                    <XAxis
                      type="number"
                      domain={[0, 1]}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: '#64748b', fontSize: 12 }}
                      tickFormatter={(value) => `${Math.round(value * 100)}%`}
                    />
                    <YAxis type="category" dataKey="name" width={104} interval={0} tickLine={false} axisLine={false} tick={{ fill: '#475569', fontSize: 12 }} />
                    <Tooltip cursor={{ fill: '#f1f5f9' }} formatter={(value) => [pct(value), 'F1']} />
                    <Bar dataKey="f1" radius={[0, 8, 8, 0]} isAnimationActive={animate}>
                      {f1Data.map((item) => (
                        <Cell key={item.name} fill={item.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard title="F1 by label" subtitle={isMockMode() ? 'Per-label F1 score for each model' : 'Per-label F1 score on English test comments'}>
              <div className="overflow-x-auto" role="region" aria-label="F1 by label table" tabIndex={0}>
                <table className="w-full min-w-[420px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th scope="col" className="py-2 pr-3 text-xs font-extrabold uppercase tracking-wide text-slate-600">Label</th>
                      {models.map((model) => (
                        <th key={model.id} scope="col" className="px-2 py-2 text-right text-xs font-extrabold uppercase tracking-wide text-slate-600">
                          {model.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {CATEGORY_LABELS.map(({ key, label }) => {
                      const values = models.map((model) => metricsByModel[model.id]?.perLabel?.[key])
                      const best = Math.max(...values.filter((value) => typeof value === 'number'))
                      return (
                        <tr key={key}>
                          <th scope="row" className="py-2.5 pr-3 font-semibold text-slate-800">{label}</th>
                          {values.map((value, i) => (
                            <td
                              key={models[i].id}
                              className={`px-2 py-2.5 text-right tabular-nums ${value === best ? 'font-bold text-slate-950' : 'text-slate-600'}`}
                            >
                              {pct(value)}
                            </td>
                          ))}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </ChartCard>
          </section>

          {selectedMetrics?.byLanguage ? <LanguageScores byLanguage={selectedMetrics.byLanguage} modelName={models.find((model) => model.id === selectedId)?.name} /> : null}

          <ChartCard title="Confusion matrix" subtitle="Toxic vs non-toxic predictions on the test split">
            <div className="mb-4 max-w-xs">
              <label htmlFor="confusion-model" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">
                Model
              </label>
              <select
                id="confusion-model"
                className="field-control min-h-11 w-full px-3 py-2.5 sm:min-h-0"
                value={selectedId}
                onChange={(e) => setPickedId(e.target.value)}
              >
                {models.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.name}
                  </option>
                ))}
              </select>
            </div>
            {selectedMetrics ? (
              <ConfusionMatrix confusion={selectedMetrics.confusion} />
            ) : (
              <EmptyState title="No metrics for this model" description="Evaluation has not been run for the selected model." />
            )}
          </ChartCard>
        </>
      ) : null}

      <DatasetCard state={datasetState} />
      <ModelDetails model={models.find((model) => model.id === detailsId)} metrics={metricsByModel[detailsId]} onClose={() => setDetailsId('')} />
      </>
      )}
    </div>
  )
}
