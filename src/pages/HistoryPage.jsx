import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, Copy, File, FileImage, FileText, History, MessageSquareText } from 'lucide-react'
import { Drawer } from '../components/Drawer'
import { ErrorState, Skeleton } from '../components/feedback'
import { HistoryFilters } from '../components/history/HistoryFilters'
import { Pagination } from '../components/history/Pagination'
import {
  DEFAULT_PAGE_SIZE,
  LABEL_OPTIONS,
  PAGE_SIZES,
  SEVERITY_OPTIONS,
  SOURCE_OPTIONS,
} from '../components/history/options'
import { PredictionResult } from '../components/PredictionResult'
import { formatDateTime } from '../utils/format'
import { TableShell } from '../components/TableShell'
import { EmptyState, LabelBadge, PageHeader, SeverityBadge } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { getPredictionHistory } from '../services/api'
import { friendlyMessage } from '../services/errors'
import { formatPercent } from '../utils/analysis'

const COLUMNS = ['Time', 'Content', 'Source', 'Label', 'Severity', 'Score', 'Model']
const SKELETON_ROWS = 5
const SEARCH_DEBOUNCE_MS = 300
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const SOURCE_LABELS = Object.fromEntries(SOURCE_OPTIONS.map((option) => [option.value, option.label]))
const SOURCE_ICONS = { text: MessageSquareText, pdf: FileText, docx: FileText, jpeg: FileImage }

const oneOf = (value, options) => (options.some((option) => option.value === value) ? value : '')
const validDate = (value) => (DATE_PATTERN.test(value ?? '') ? value : '')

function readParams(searchParams) {
  const pageValue = Number.parseInt(searchParams.get('page') ?? '', 10)
  const sizeValue = Number.parseInt(searchParams.get('pageSize') ?? '', 10)
  return {
    page: Number.isInteger(pageValue) && pageValue >= 1 ? pageValue : 1,
    pageSize: PAGE_SIZES.includes(sizeValue) ? sizeValue : DEFAULT_PAGE_SIZE,
    q: searchParams.get('q') ?? '',
    label: oneOf(searchParams.get('label'), LABEL_OPTIONS),
    severity: oneOf(searchParams.get('severity'), SEVERITY_OPTIONS),
    source: oneOf(searchParams.get('source'), SOURCE_OPTIONS),
    from: validDate(searchParams.get('from')),
    to: validDate(searchParams.get('to')),
  }
}

function SourceBadge({ source }) {
  const Icon = SOURCE_ICONS[source] ?? File
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700">
      <Icon className="h-4 w-4 text-slate-400" aria-hidden="true" />
      {SOURCE_LABELS[source] ?? source}
    </span>
  )
}

function ContentPreview({ item }) {
  if (item.source !== 'text') {
    const Icon = SOURCE_ICONS[item.source] ?? File
    return (
      <span className="flex min-w-0 items-center gap-2">
        <Icon className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        <span className="truncate">{item.fileName ?? 'Uploaded file'}</span>
      </span>
    )
  }
  return <span dir="auto" className="block truncate">{item.text}</span>
}

function HistoryRow({ item, onOpen }) {
  return (
    <tr className="cursor-pointer transition-colors hover:bg-slate-50" onClick={() => onOpen(item)}>
      <td className="whitespace-nowrap px-4 py-4 text-sm font-medium text-slate-600">{formatDateTime(item.createdAt)}</td>
      <td className="max-w-[18rem] px-4 py-2">
        <button
          type="button"
          className="block min-h-11 w-full rounded text-left text-sm font-semibold text-slate-900"
          onClick={(event) => {
            event.stopPropagation()
            onOpen(item)
          }}
        >
          <span className="sr-only">Open details for {item.predictionId}: </span>
          <ContentPreview item={item} />
        </button>
      </td>
      <td className="px-4 py-4">
        <SourceBadge source={item.source} />
      </td>
      <td className="px-4 py-4">
        <LabelBadge label={item.label} />
      </td>
      <td className="px-4 py-4">
        <SeverityBadge severity={item.severity} />
      </td>
      <td className="px-4 py-4 text-right text-sm font-bold tabular-nums text-slate-950">{formatPercent(item.toxicityScore)}</td>
      <td className="whitespace-nowrap px-4 py-4 text-sm font-medium text-slate-600">{item.model.name}</td>
    </tr>
  )
}

function HistoryCard({ item, onOpen }) {
  return (
    <li>
      <button
        type="button"
        className="premium-panel block w-full min-w-0 p-4 text-left transition-colors hover:bg-slate-50"
        onClick={() => onOpen(item)}
      >
        <span className="sr-only">Open details for {item.predictionId}</span>
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-slate-500">{formatDateTime(item.createdAt)}</span>
          <span className="text-sm font-bold tabular-nums text-slate-950">{formatPercent(item.toxicityScore)}</span>
        </div>
        <div className="mt-2 text-sm font-semibold text-slate-900">
          {item.source !== 'text' ? (
            <ContentPreview item={item} />
          ) : (
            <span dir="auto" className="line-clamp-2 break-words [overflow-wrap:anywhere]">{item.text}</span>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <LabelBadge label={item.label} />
          <SeverityBadge severity={item.severity} />
          <SourceBadge source={item.source} />
        </div>
        <p className="mt-2 text-xs font-medium text-slate-500">
          {item.model.name} · <span className="font-mono">{item.predictionId}</span>
        </p>
      </button>
    </li>
  )
}

function copyWithFallback(value) {
  const field = document.createElement('textarea')
  field.value = value
  field.setAttribute('readonly', '')
  field.style.position = 'fixed'
  field.style.opacity = '0'
  document.body.appendChild(field)
  field.select()
  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    field.remove()
  }
}

function CopyButton({ value, label = 'Copy' }) {
  const [state, setState] = useState('idle')

  useEffect(() => {
    if (state === 'idle') return undefined
    const timer = setTimeout(() => setState('idle'), 1800)
    return () => clearTimeout(timer)
  }, [state])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setState('copied')
    } catch {
      // The clipboard API is blocked in some browsers and frames; fall back to a hidden textarea.
      setState(copyWithFallback(value) ? 'copied' : 'failed')
    }
  }

  return (
    <button
      type="button"
      className="ghost-button min-h-11 px-2! py-1.5! text-xs! sm:min-h-0"
      onClick={copy}
      aria-label={state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : label}
    >
      {state === 'copied' ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
      <span aria-live="polite">{state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : 'Copy'}</span>
    </button>
  )
}

function MetaRow({ label, children }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[8rem_1fr] sm:gap-3">
      <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="min-w-0 text-sm font-semibold text-slate-900">{children}</dd>
    </div>
  )
}

function PredictionDetails({ item }) {
  return (
    <div className="space-y-6">
      <section aria-labelledby="history-detail-content">
        <h3 id="history-detail-content" className="text-xs font-bold uppercase tracking-wide text-slate-500">
          {item.source === 'text' ? 'Comment' : 'Extracted text'}
        </h3>
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="history-detail-content"
          dir="auto"
          className="mt-2 max-h-72 overflow-y-auto whitespace-pre-wrap wrap-break-word [overflow-wrap:anywhere] rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-sm leading-6 text-slate-800"
        >
          {item.text}
        </div>
      </section>

      <PredictionResult prediction={item} />

      <section aria-labelledby="history-detail-meta">
        <h3 id="history-detail-meta" className="text-xs font-bold uppercase tracking-wide text-slate-500">
          Details
        </h3>
        <dl className="mt-3 space-y-3 rounded-xl border border-slate-200 p-4">
          <MetaRow label="Prediction ID">
            <span className="flex flex-wrap items-center gap-2">
              <span className="break-all font-mono text-xs">{item.predictionId}</span>
              <CopyButton value={item.predictionId} label="Copy prediction ID" />
            </span>
          </MetaRow>
          <MetaRow label="Created at">{formatDateTime(item.createdAt)}</MetaRow>
          <MetaRow label="Language">{item.language || '—'}</MetaRow>
          <MetaRow label="Source">{SOURCE_LABELS[item.source] ?? item.source}</MetaRow>
          {item.fileName ? <MetaRow label="File name">{item.fileName}</MetaRow> : null}
        </dl>
      </section>
    </div>
  )
}

export function HistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { page, pageSize, q: urlQ, label, severity, source, from, to } = readParams(searchParams)
  const [selected, setSelected] = useState(null)

  // Live search text, debounced into the URL. Re-synced when the URL changes underneath it (back button, reset).
  const [searchText, setSearchText] = useState(urlQ)
  const [syncedQ, setSyncedQ] = useState(urlQ)
  if (urlQ !== syncedQ) {
    setSyncedQ(urlQ)
    if (urlQ.trim() !== searchText.trim()) setSearchText(urlQ)
  }

  const updateParams = useCallback(
    (updates, { replace = false, keepPage = false } = {}) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          Object.entries(updates).forEach(([key, value]) => {
            const isDefault = value === '' || value == null || (key === 'page' && value === 1) || (key === 'pageSize' && value === DEFAULT_PAGE_SIZE)
            if (isDefault) next.delete(key)
            else next.set(key, String(value))
          })
          if (!keepPage) next.delete('page')
          return next
        },
        { replace },
      )
    },
    [setSearchParams],
  )

  useEffect(() => {
    if (searchText.trim() === urlQ.trim()) return undefined
    const timer = setTimeout(() => {
      updateParams({ q: searchText.trim() ? searchText : '' }, { replace: true })
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [searchText, urlQ, updateParams])

  const trimmedQ = urlQ.trim()
  const { data, error, loading, reload } = useAsync(
    ({ signal }) =>
      getPredictionHistory({
        page,
        pageSize,
        q: trimmedQ || undefined,
        label: label || undefined,
        severity: severity || undefined,
        source: source || undefined,
        from: from || undefined,
        to: to || undefined,
        signal,
      }),
    [page, pageSize, trimmedQ, label, severity, source, from, to],
  )

  // A stale ?page= beyond the last page (shrunk results, edited URL) snaps back to the last page.
  const totalPages = data?.totalPages
  useEffect(() => {
    if (!loading && !error && totalPages && page > totalPages) {
      updateParams({ page: totalPages }, { replace: true, keepPage: true })
    }
  }, [loading, error, totalPages, page, updateParams])

  const hasFilters = Boolean(trimmedQ || searchText.trim() || label || severity || source || from || to)
  const rangeError = from && to && from > to ? '"From" date is after the "To" date, so no predictions can match.' : ''

  const resetFilters = () => {
    setSearchText('')
    updateParams({ q: '', label: '', severity: '', source: '', from: '', to: '' })
  }

  const items = data?.items ?? []
  const firstLoad = loading && !data
  const refetching = loading && Boolean(data)
  const outOfRange = Boolean(data) && page > data.totalPages

  let content
  if (error) {
    content = <ErrorState title="Could not load prediction history" message={friendlyMessage(error)} onRetry={reload} />
  } else if (firstLoad || outOfRange || (refetching && data.items.length === 0)) {
    // Skeleton instead of a stale empty state or empty table: useAsync keeps the previous response while
    // refetching, and an item-less response (no matches, or a page past the end) says nothing about the new request.
    content = (
      <div className="premium-panel space-y-3 p-4" role="status" aria-label="Loading prediction history">
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <Skeleton key={index} className="h-12 w-full" />
        ))}
      </div>
    )
  } else if (data && data.total === 0) {
    content = hasFilters ? (
      <div role="status">
        <EmptyState
          icon={History}
          title="No predictions match these filters"
          description="Try a different search or widen the date range, or use Reset filters above."
        />
      </div>
    ) : (
      <div className="space-y-4 text-center">
        <EmptyState icon={History} title="No predictions yet" description="Analyzed comments and documents will appear here." />
        <Link to="/analyze" className="primary-button">
          Analyze a comment
        </Link>
      </div>
    )
  } else if (data) {
    content = (
      <div className="space-y-4">
        <div aria-busy={refetching} className={`transition-opacity ${refetching ? 'opacity-60' : ''}`}>
          <TableShell label="Prediction history" columns={COLUMNS} className="hidden xl:block">
            {items.map((item) => (
              <HistoryRow key={item.predictionId} item={item} onOpen={setSelected} />
            ))}
          </TableShell>
          <ul className="space-y-3 xl:hidden" aria-label="Prediction history">
            {items.map((item) => (
              <HistoryCard key={item.predictionId} item={item} onOpen={setSelected} />
            ))}
          </ul>
        </div>
        <Pagination
          page={page}
          pageSize={pageSize}
          total={data.total}
          totalPages={data.totalPages}
          onPageChange={(next) => updateParams({ page: next }, { keepPage: true })}
          onPageSizeChange={(size) => updateParams({ pageSize: size })}
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Prediction History" description="Every comment and document the AI has analyzed." />

      <HistoryFilters
        values={{ q: searchText, label, severity, source, from, to }}
        hasFilters={hasFilters}
        rangeError={rangeError}
        onSearchChange={setSearchText}
        onChange={(key, value) => updateParams({ [key]: value })}
        onReset={resetFilters}
      />

      {content}

      <Drawer open={Boolean(selected)} title="Prediction details" onClose={() => setSelected(null)}>
        {selected ? <PredictionDetails item={selected} /> : null}
      </Drawer>
    </div>
  )
}
