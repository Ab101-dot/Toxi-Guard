import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Eraser, Send } from 'lucide-react'
import { predictText } from '../../services/api'
import { ApiError, friendlyMessage } from '../../services/errors'
import { revealIfBelowFold } from '../../utils/motion'
import { TEXT_MAX, validateCommentText } from '../../utils/validation'
import { ErrorState, FieldError } from '../feedback'
import { PredictionResult } from '../PredictionResult'
import { LoadingState } from '../ui'

const EXAMPLES = ['I hate this', 'Tum jahil ho']
const FIELD_ERROR_ID = 'analyze-text-error'
const COUNTER_ID = 'analyze-text-counter'

function ResultEmpty({ onExample }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-sm font-medium text-slate-600">
      <p>Results appear here after you analyze a comment or document.</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Try</span>
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => onExample(example)}
            className="pressable min-h-11 rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm font-bold text-slate-700 hover:border-blue-400 hover:text-blue-700 sm:min-h-0 sm:px-3 sm:text-xs"
          >
            {example}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * Text analysis form. The form renders in place; its result renders into resultSlot
 * (a DOM node owned by the page) so both tabs can keep their state while hidden.
 */
export function TextAnalyzeForm({ active, resultSlot, modelId, language, modelsLoading, onPredictionComplete }) {
  const [text, setText] = useState('')
  const [fieldError, setFieldError] = useState(null)
  const [submitted, setSubmitted] = useState(false)
  const [request, setRequest] = useState({ status: 'idle', prediction: null, error: null })

  const textareaRef = useRef(null)
  const pendingRef = useRef(false)
  const controllerRef = useRef(null)
  const mountedRef = useRef(false)
  const lastPayloadRef = useRef(null)
  const completeRef = useRef(onPredictionComplete)
  const resultSlotRef = useRef(resultSlot)

  useEffect(() => {
    completeRef.current = onPredictionComplete
    resultSlotRef.current = resultSlot
  })

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      controllerRef.current?.abort()
    }
  }, [])

  const run = async (payload) => {
    if (pendingRef.current) return
    pendingRef.current = true
    lastPayloadRef.current = payload
    const controller = new AbortController()
    controllerRef.current = controller
    setRequest({ status: 'loading', prediction: null, error: null })
    setFieldError(null)
    // On a phone the result sits below the form, so bring it into view once it has rendered.
    requestAnimationFrame(() => revealIfBelowFold(resultSlotRef.current))

    try {
      const prediction = await predictText({ ...payload, signal: controller.signal })
      if (!mountedRef.current) return
      // The app may adjust the severity to match the saved thresholds, so show what it returns.
      const shown =
        completeRef.current?.(prediction, {
          text: payload.text,
          language: payload.language,
          source: 'text',
          fileName: null,
        }) ?? prediction
      setRequest({ status: 'success', prediction: shown, error: null })
    } catch (error) {
      if (error?.name === 'AbortError' || !mountedRef.current) return
      if (error instanceof ApiError && error.fieldErrors?.text) {
        setFieldError(error.fieldErrors.text)
        setRequest({ status: 'idle', prediction: null, error: null })
      } else {
        setRequest({ status: 'error', prediction: null, error })
      }
    } finally {
      pendingRef.current = false
    }
  }

  const submit = () => {
    if (pendingRef.current) return
    setSubmitted(true)
    const problem = validateCommentText(text)
    setFieldError(problem)
    if (problem) {
      textareaRef.current?.focus()
      return
    }
    run({ text: text.trim(), language, modelId })
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    submit()
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      submit()
    }
  }

  const handleChange = (event) => {
    const next = event.target.value
    setText(next)
    // A shown error clears as soon as the input is acceptable again.
    if (fieldError && !validateCommentText(next)) setFieldError(null)
  }

  const handleBlur = () => {
    if (submitted) setFieldError(validateCommentText(text))
  }

  const handleClear = () => {
    setText('')
    setFieldError(null)
    setSubmitted(false)
    textareaRef.current?.focus()
  }

  const fillExample = (example) => {
    setText(example)
    setFieldError(null)
    textareaRef.current?.focus()
  }

  const overLimit = text.length > TEXT_MAX
  const isLoading = request.status === 'loading'
  const describedBy = [COUNTER_ID, fieldError ? FIELD_ERROR_ID : null].filter(Boolean).join(' ')

  let result
  if (request.status === 'loading') {
    result = <LoadingState label="Analyzing comment..." />
  } else if (request.status === 'success') {
    result = <PredictionResult prediction={request.prediction} />
  } else if (request.status === 'error') {
    result = (
      <ErrorState
        title="Analysis failed"
        message={friendlyMessage(request.error)}
        onRetry={() => run(lastPayloadRef.current)}
      />
    )
  } else {
    result = <ResultEmpty onExample={fillExample} />
  }

  return (
    <>
      <form onSubmit={handleSubmit} noValidate className="grid gap-5">
        <div>
          <label htmlFor="analyze-text" className="mb-2 block text-sm font-semibold text-slate-700">
            Comment text
          </label>
          <textarea
            id="analyze-text"
            ref={textareaRef}
            rows="8"
            value={text}
            onChange={handleChange}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            placeholder="Enter a user comment to analyze..."
            dir="auto"
            aria-invalid={fieldError ? 'true' : undefined}
            aria-describedby={describedBy}
            className={`field-control w-full px-4 py-3 leading-6 ${fieldError ? 'border-red-400' : ''}`}
          />
          <div className="mt-1.5 flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <FieldError id={FIELD_ERROR_ID} message={fieldError} />
            </div>
            <p
              id={COUNTER_ID}
              className={`shrink-0 text-xs font-semibold tabular-nums ${overLimit ? 'text-red-600' : 'text-slate-500'}`}
            >
              {text.length.toLocaleString('en-US')} / {TEXT_MAX.toLocaleString('en-US')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="primary-button h-12 flex-1 justify-center" disabled={isLoading || modelsLoading}>
            <Send className="h-4 w-4" aria-hidden="true" />
            {isLoading ? 'Analyzing...' : 'Analyze Comment'}
          </button>
          <button type="button" className="ghost-button h-12" onClick={handleClear} disabled={!text}>
            <Eraser className="h-4 w-4" aria-hidden="true" />
            Clear
          </button>
        </div>
        <p className="-mt-2 text-xs font-medium text-slate-500">Press Ctrl or Cmd + Enter to analyze.</p>
      </form>

      {active && resultSlot ? createPortal(result, resultSlot) : null}
    </>
  )
}
