import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { FileText, MessageSquareText } from 'lucide-react'
import { TableShell } from '../components/TableShell'
import { CommentDetailModal, EmptyState, FilterBar, LabelBadge, PageHeader, SeverityBadge, StatusBadge } from '../components/ui'
import { formatPercent } from '../utils/analysis'
import { formatDateTime } from '../utils/format'

const filters = ['All', 'Toxic', 'Non-Toxic', 'High Severity', 'Roman Urdu']
const COLUMNS = ['Comment', 'Result', 'Status', 'Date/time', 'Actions']
const FILE_PREFIX = /^(?:Text extracted from|OCR text from) (.+?)\n+/

/** Uploaded documents store their extracted text; show the file name and a short body instead of the whole prefix. */
function splitDocumentText(content) {
  const match = FILE_PREFIX.exec(content ?? '')
  if (!match) return { fileName: null, body: content ?? '' }
  return { fileName: match[1], body: content.slice(match[0].length) }
}

function CommentText({ content, clamp = 'line-clamp-3' }) {
  const { fileName, body } = splitDocumentText(content)
  return (
    <div className="min-w-0">
      {fileName ? (
        <span className="mb-1.5 inline-flex max-w-full items-center gap-1.5 rounded-md bg-slate-100 px-2 py-1 text-xs font-bold text-slate-700">
          <FileText className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
          <span className="truncate">{fileName}</span>
        </span>
      ) : null}
      <p dir="auto" className={`${clamp} break-words text-sm font-medium leading-6 text-slate-700 [overflow-wrap:anywhere]`}>
        {body}
      </p>
    </div>
  )
}

function RowActions({ comment, onView, onMarkReviewed, onDismiss, large = false }) {
  const size = large ? 'min-h-11 flex-1 justify-center' : 'h-9 px-3'
  return (
    <div className={large ? 'flex gap-2' : 'flex items-center gap-2'}>
      <button type="button" className={`secondary-button whitespace-nowrap ${size}`} onClick={() => onView(comment.id)}>
        View
      </button>
      <button
        type="button"
        className={`secondary-button whitespace-nowrap ${size}`}
        disabled={comment.status === 'Reviewed'}
        title={comment.status === 'Reviewed' ? 'Already reviewed' : undefined}
        onClick={() => onMarkReviewed(comment.id)}
      >
        {comment.status === 'Reviewed' ? 'Reviewed' : 'Review'}
      </button>
      <button
        type="button"
        className={`ghost-button whitespace-nowrap ${size} ${large ? 'border border-slate-200' : ''}`}
        disabled={comment.status === 'Dismissed'}
        title={comment.status === 'Dismissed' ? 'Already dismissed' : undefined}
        onClick={() => onDismiss(comment.id)}
      >
        {comment.status === 'Dismissed' ? 'Dismissed' : 'Dismiss'}
      </button>
    </div>
  )
}

export function CommentsPage({ comments, onMarkReviewed, onDismiss }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [activeFilter, setActiveFilter] = useState('All')
  const [selectedCommentId, setSelectedCommentId] = useState(null)

  const routeSelectedComment = useMemo(() => {
    const requestedId = location.state?.selectedCommentId
    return requestedId ? comments.find((comment) => comment.id === requestedId) ?? null : null
  }, [comments, location.state])

  const selectedComment = useMemo(() => {
    if (selectedCommentId) {
      return comments.find((comment) => comment.id === selectedCommentId) ?? null
    }
    return routeSelectedComment
  }, [comments, routeSelectedComment, selectedCommentId])

  const filteredComments = useMemo(
    () =>
      comments.filter((comment) => {
        if (activeFilter === 'Toxic') return comment.label === 'Toxic'
        if (activeFilter === 'Non-Toxic') return comment.label === 'Non-Toxic'
        if (activeFilter === 'High Severity') return comment.severity === 'High'
        if (activeFilter === 'Roman Urdu') return comment.language === 'Roman Urdu'
        return true
      }),
    [activeFilter, comments],
  )

  const actions = { onView: setSelectedCommentId, onMarkReviewed, onDismiss }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Moderation Queue"
        sampleData
        description="Review analyzed comments, filter by risk, and update their status."
      />

      <FilterBar
        activeFilter={activeFilter}
        filters={filters}
        onFilterChange={setActiveFilter}
        extra={
          <p role="status" className="text-sm font-semibold text-slate-600">
            Showing <span className="tabular-nums text-slate-950">{filteredComments.length}</span> of{' '}
            <span className="tabular-nums text-slate-950">{comments.length}</span> comments
          </p>
        }
      />

      {filteredComments.length === 0 ? (
        <div className="space-y-4 text-center">
          <EmptyState
            icon={MessageSquareText}
            title={comments.length === 0 ? 'No comments yet' : `No comments match "${activeFilter}"`}
            description={
              comments.length === 0
                ? 'Analyzed comments will appear here for review.'
                : 'Try another filter, or show every comment.'
            }
          />
          {comments.length === 0 ? (
            <Link to="/analyze" className="primary-button">
              Analyze a comment
            </Link>
          ) : (
            <button type="button" className="secondary-button min-h-11 sm:min-h-0" onClick={() => setActiveFilter('All')}>
              Show all comments
            </button>
          )}
        </div>
      ) : (
        <>
          <TableShell label="Moderation queue" columns={COLUMNS} className="hidden xl:block">
            {filteredComments.map((comment) => (
              <tr key={comment.id} className="align-top transition-colors hover:bg-slate-50/80">
                <td className="min-w-[14rem] max-w-md px-4 py-4">
                  <CommentText content={comment.content} />
                  <p className="mt-2 text-xs font-semibold text-slate-500">
                    {comment.language} · <span className="font-mono">{comment.id}</span>
                    {comment.predictionId ? <> · <span className="font-mono">{comment.predictionId}</span></> : null}
                  </p>
                </td>
                <td className="px-4 py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <LabelBadge label={comment.label} />
                    <SeverityBadge severity={comment.severity} />
                  </div>
                  <p className="mt-2 text-sm font-extrabold tabular-nums text-slate-950">{formatPercent(comment.toxicityScore)} toxic</p>
                </td>
                <td className="px-4 py-4"><StatusBadge status={comment.status} /></td>
                <td className="whitespace-nowrap px-4 py-4 text-sm font-medium text-slate-600">{formatDateTime(comment.createdAt)}</td>
                <td className="min-w-[15.5rem] px-4 py-4"><RowActions comment={comment} {...actions} /></td>
              </tr>
            ))}
          </TableShell>

          <ul className="space-y-3 xl:hidden" aria-label="Moderation queue">
            {filteredComments.map((comment) => (
              <li key={comment.id} className="premium-panel min-w-0 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <LabelBadge label={comment.label} />
                  <SeverityBadge severity={comment.severity} />
                  <StatusBadge status={comment.status} />
                  <span className="ml-auto text-sm font-extrabold tabular-nums text-slate-950">{formatPercent(comment.toxicityScore)}</span>
                </div>
                <div className="mt-3">
                  <CommentText content={comment.content} clamp="line-clamp-4" />
                </div>
                <p className="mt-2 break-words text-xs font-semibold text-slate-500">
                  {comment.language} · {formatDateTime(comment.createdAt)} · <span className="font-mono">{comment.id}</span>
                </p>
                <div className="mt-4">
                  <RowActions comment={comment} {...actions} large />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <CommentDetailModal
        comment={selectedComment}
        onClose={() => {
          setSelectedCommentId(null)
          if (location.state?.selectedCommentId) {
            navigate(location.pathname, { replace: true, state: {} })
          }
        }}
      />
    </div>
  )
}
