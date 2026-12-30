import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FileSearch, X } from 'lucide-react'
import { analyzeDocument } from '../../services/api'
import { friendlyMessage } from '../../services/errors'
import { formatPercent } from '../../utils/analysis'
import { revealIfBelowFold } from '../../utils/motion'
import { fileSourceType, validateUploadFile } from '../../utils/validation'
import { ErrorState } from '../feedback'
import { PredictionResult } from '../PredictionResult'
import { LabelBadge, SeverityBadge } from '../ui'
import { FileDropzone } from './FileDropzone'

const FILE_ERROR_ID = 'analyze-file-error'
const FILE_ERROR_CODES = ['FILE_TOO_LARGE', 'UNSUPPORTED_FILE']

function UploadProgress({ progress }) {
  const processing = progress >= 100
  return (
    <div className="rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-3">
      <div className="flex items-center justify-between text-sm font-bold text-cyan-900">
        <span>{processing ? 'Analyzing document...' : 'Uploading document...'}</span>
        <span className="tabular-nums">{progress}%</span>
      </div>
      <div
        role="progressbar"
        aria-label="Document upload progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        className="mt-2 h-2 overflow-hidden rounded-full bg-cyan-100"
      >
        <div className="progress-fill h-full w-full bg-cyan-600" style={{ transform: `scaleX(${Math.min(Math.max(progress, 0), 100) / 100})` }} />
      </div>
    </div>
  )
}

function DocumentResult({ result }) {
  const flagged = result.segments.filter((segment) => segment.prediction.label === 'Toxic')

  return (
    <div className="space-y-5">
      <PredictionResult prediction={result.overall} />

      <details className="group rounded-xl border border-slate-200 bg-slate-50/80">
        <summary className="flex min-h-11 cursor-pointer select-none items-center px-4 py-3 text-sm font-bold text-slate-800">Extracted text</summary>
        <pre dir="auto" className="max-h-64 overflow-auto whitespace-pre-wrap break-words [overflow-wrap:anywhere] border-t border-slate-200 px-4 py-3 font-sans text-sm leading-6 text-slate-700">
          {result.extractedText || 'No text was extracted.'}
        </pre>
      </details>

      <section aria-labelledby="flagged-segments-heading">
        <h3 id="flagged-segments-heading" className="text-sm font-bold text-slate-900">
          Flagged segments
          {flagged.length ? <span className="ml-2 text-slate-500">({flagged.length})</span> : null}
        </h3>
        {flagged.length === 0 ? (
          <p className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
            No toxic segments found
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {flagged.map((segment) => (
              <li key={segment.index} className="rounded-xl border border-red-200 bg-red-50/70 p-4">
                <p dir="auto" className="break-words text-sm leading-6 text-slate-900 [overflow-wrap:anywhere]">
                  <mark className="rounded bg-red-200/70 px-1 py-0.5 text-slate-950">{segment.text}</mark>
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <LabelBadge label={segment.prediction.label} />
                  <SeverityBadge severity={segment.prediction.severity} />
                  <span className="text-xs font-semibold text-slate-600">
                    Score <span className="tabular-nums text-slate-950">{formatPercent(segment.prediction.toxicityScore)}</span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function ResultEmpty() {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-sm font-medium text-slate-600">
      Results appear here after you analyze a comment or document.
    </div>
  )
}

/**
 * Document analysis panel. The form renders in place; its result renders into resultSlot
 * (a DOM node owned by the page) so both tabs can keep their state while hidden.
 */
export function DocumentAnalyzePanel({ active, resultSlot, modelId, language, modelsLoading, onPredictionComplete }) {
  const [file, setFile] = useState(null)
  const [fileError, setFileError] = useState(null)
  const [request, setRequest] = useState({ status: 'idle', progress: 0, result: null, error: null })

  const pendingRef = useRef(false)
  const controllerRef = useRef(null)
  const mountedRef = useRef(false)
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

  const handleSelect = (candidate) => {
    const problem = validateUploadFile(candidate)
    if (problem) {
      setFileError(problem)
      return
    }
    setFileError(null)
    setFile(candidate)
    setRequest({ status: 'idle', progress: 0, result: null, error: null })
  }

  const handleRemove = () => {
    setFile(null)
    setFileError(null)
    setRequest({ status: 'idle', progress: 0, result: null, error: null })
  }

  const run = async () => {
    if (pendingRef.current || !file) return
    const problem = validateUploadFile(file)
    if (problem) {
      setFileError(problem)
      return
    }

    pendingRef.current = true
    const controller = new AbortController()
    controllerRef.current = controller
    setFileError(null)
    setRequest({ status: 'loading', progress: 0, result: null, error: null })
    // On a phone the result sits below the form, so bring it into view once it has rendered.
    requestAnimationFrame(() => revealIfBelowFold(resultSlotRef.current))

    try {
      const result = await analyzeDocument({
        file,
        language,
        modelId,
        signal: controller.signal,
        onProgress: (value) => {
          if (controller.signal.aborted || !mountedRef.current) return
          setRequest((current) => (current.status === 'loading' ? { ...current, progress: value } : current))
        },
      })
      if (!mountedRef.current || controller.signal.aborted) return
      // The app may adjust the severity to match the saved thresholds, so show what it returns.
      const overall =
        completeRef.current?.(result.overall, {
          text: result.extractedText,
          language,
          source: fileSourceType(file.name),
          fileName: file.name,
        }) ?? result.overall
      setRequest({ status: 'success', progress: 100, result: { ...result, overall }, error: null })
    } catch (error) {
      if (error?.name === 'AbortError' || !mountedRef.current) return
      if (FILE_ERROR_CODES.includes(error?.code)) {
        setFileError(friendlyMessage(error))
        setRequest({ status: 'idle', progress: 0, result: null, error: null })
      } else {
        setRequest({ status: 'error', progress: 0, result: null, error })
      }
    } finally {
      // A cancelled run must not release the guard of a newer one.
      if (controllerRef.current === controller) pendingRef.current = false
    }
  }

  const handleCancel = () => {
    controllerRef.current?.abort()
    pendingRef.current = false
    setRequest({ status: 'idle', progress: 0, result: null, error: null })
  }

  const isLoading = request.status === 'loading'

  let result
  if (isLoading) {
    result = <UploadProgress progress={request.progress} />
  } else if (request.status === 'success') {
    result = <DocumentResult result={request.result} />
  } else if (request.status === 'error') {
    result = <ErrorState title="Document analysis failed" message={friendlyMessage(request.error)} onRetry={run} />
  } else {
    result = <ResultEmpty />
  }

  return (
    <>
      <div className="grid gap-5">
        <FileDropzone
          file={file}
          error={fileError}
          errorId={FILE_ERROR_ID}
          disabled={isLoading}
          onSelect={handleSelect}
          onRemove={handleRemove}
        />
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="primary-button h-12 flex-1 justify-center"
            onClick={run}
            disabled={!file || isLoading || modelsLoading}
          >
            <FileSearch className="h-4 w-4" aria-hidden="true" />
            {isLoading ? 'Analyzing...' : 'Analyze document'}
          </button>
          {isLoading ? (
            <button type="button" className="ghost-button h-12" onClick={handleCancel}>
              <X className="h-4 w-4" aria-hidden="true" />
              Cancel
            </button>
          ) : null}
        </div>
      </div>

      {active && resultSlot ? createPortal(result, resultSlot) : null}
    </>
  )
}
