import { useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { DocumentAnalyzePanel } from '../components/analyze/DocumentAnalyzePanel'
import { TextAnalyzeForm } from '../components/analyze/TextAnalyzeForm'
import { FieldError } from '../components/feedback'
import { PageHeader } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { getModels } from '../services/api'
import { friendlyMessage } from '../services/errors'

const TABS = [
  { id: 'text', label: 'Text' },
  { id: 'document', label: 'Document' },
]
const MODELS_ERROR_ID = 'analyze-models-error'

function pickModelId(models, chosenId, defaultModelId) {
  if (!models?.length) return undefined
  const has = (id) => id && models.some((model) => model.id === id)
  if (has(chosenId)) return chosenId
  if (has(defaultModelId)) return defaultModelId
  return (models.find((model) => model.isDefault) ?? models[0]).id
}

export function AnalyzePage({ defaultModelId, onPredictionComplete }) {
  const [tab, setTab] = useState('text')
  const [chosenModelId, setChosenModelId] = useState(null)
  const [resultSlot, setResultSlot] = useState(null)
  const tabRefs = useRef({})

  const { data: models, error: modelsError, loading: modelsLoading, reload } = useAsync(() => getModels(), [])
  const modelId = pickModelId(models, chosenModelId, defaultModelId)
  // The model works out the language itself.
  const language = 'Auto'
  const modelsFailed = Boolean(modelsError) && !models

  // A file dropped outside the dropzone must not make the browser open it and wipe the in-memory demo data.
  useEffect(() => {
    const block = (event) => event.preventDefault()
    window.addEventListener('dragover', block)
    window.addEventListener('drop', block)
    return () => {
      window.removeEventListener('dragover', block)
      window.removeEventListener('drop', block)
    }
  }, [])

  const handleTabKeyDown = (event) => {
    const index = TABS.findIndex((item) => item.id === tab)
    let next = null
    if (event.key === 'ArrowRight') next = (index + 1) % TABS.length
    else if (event.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = TABS.length - 1
    if (next === null) return
    event.preventDefault()
    setTab(TABS[next].id)
    tabRefs.current[TABS[next].id]?.focus()
  }

  const panelProps = { resultSlot, modelId, language, modelsLoading: modelsLoading && !models, onPredictionComplete }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analyze Comment"
        description="Check a comment or a PDF, DOCX or JPEG file for toxic content."
      />

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="premium-panel p-6" aria-label="Analysis input">
          <div role="tablist" aria-label="Input type" onKeyDown={handleTabKeyDown} className="mb-5 inline-flex rounded-lg bg-slate-100 p-1">
            {TABS.map((item) => {
              const selected = tab === item.id
              return (
                <button
                  key={item.id}
                  ref={(node) => {
                    tabRefs.current[item.id] = node
                  }}
                  type="button"
                  role="tab"
                  id={`analyze-tab-${item.id}`}
                  aria-selected={selected}
                  aria-controls={`analyze-panel-${item.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setTab(item.id)}
                  className={`pressable min-h-11 rounded-md px-5 py-2 text-sm font-bold sm:min-h-0 ${
                    selected ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {item.label}
                </button>
              )
            })}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <p className="mb-2 text-sm font-semibold text-slate-700">Language</p>
              <p className="flex min-h-12 items-center rounded-lg border border-slate-200 bg-slate-50 px-4 text-sm font-bold text-slate-800">
                Detected automatically
              </p>
              <p className="mt-1.5 text-xs font-medium text-slate-500">
                Every model handles English, Urdu, Roman Urdu and mixed comments.
              </p>
            </div>
            <div>
              <label htmlFor="analyze-model" className="mb-2 block text-sm font-semibold text-slate-700">Model</label>
              <div className="flex gap-2">
                <select
                  id="analyze-model"
                  value={modelId ?? ''}
                  onChange={(event) => setChosenModelId(event.target.value)}
                  disabled={!models}
                  aria-describedby={modelsFailed ? MODELS_ERROR_ID : undefined}
                  className="field-control h-12 min-w-0 flex-1 px-4 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
                >
                  {models ? (
                    models.map((model) => (
                      <option key={model.id} value={model.id}>
                        {model.name}
                      </option>
                    ))
                  ) : (
                    <option value="">{modelsFailed ? 'Models unavailable' : 'Loading models…'}</option>
                  )}
                </select>
                {modelsFailed ? (
                  <button type="button" className="secondary-button h-12 shrink-0" onClick={reload} aria-label="Retry loading models">
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    Retry
                  </button>
                ) : null}
              </div>
              {modelsFailed ? <FieldError id={MODELS_ERROR_ID} message={friendlyMessage(modelsError)} /> : null}
            </div>
          </div>

          <div className="mt-5">
            <div role="tabpanel" id="analyze-panel-text" aria-labelledby="analyze-tab-text" hidden={tab !== 'text'}>
              <TextAnalyzeForm active={tab === 'text'} {...panelProps} />
            </div>
            <div role="tabpanel" id="analyze-panel-document" aria-labelledby="analyze-tab-document" hidden={tab !== 'document'}>
              <DocumentAnalyzePanel active={tab === 'document'} {...panelProps} />
            </div>
          </div>
        </section>

        <section className="premium-panel p-6">
          <h2 className="text-lg font-bold text-slate-950">Prediction result</h2>
          <p className="mt-2 text-sm text-slate-500">The model&apos;s verdict, category scores and suggested action appear here.</p>
          <div ref={setResultSlot} aria-live="polite" className="mt-6 scroll-mt-24" />
        </section>
      </div>
    </div>
  )
}
