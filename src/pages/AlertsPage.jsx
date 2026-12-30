import { useMemo, useState } from 'react'
import { AlertCard, CommentDetailModal, EmptyState, PageHeader } from '../components/ui'

// Pending alerts first, then newest first inside each group. createdAt is "YYYY-MM-DD HH:mm", so it sorts as text.
const byPriority = (a, b) => {
  const pending = Number(b.status === 'Pending') - Number(a.status === 'Pending')
  return pending || String(b.createdAt).localeCompare(String(a.createdAt)) || String(b.id).localeCompare(String(a.id))
}

export function AlertsPage({ alerts, comments, onResolveAlert }) {
  const [viewedCommentId, setViewedCommentId] = useState(null)
  const sortedAlerts = useMemo(() => [...alerts].sort(byPriority), [alerts])
  const viewedComment = viewedCommentId ? comments.find((comment) => comment.id === viewedCommentId) ?? null : null

  return (
    <div className="space-y-6">
      <PageHeader
        title="Alerts"
        sampleData
        description="High-risk toxic comments that need attention. Resolve alerts once they're handled."
      />

      {sortedAlerts.length === 0 ? (
        <EmptyState title="No alerts yet" description="High-severity toxic comments will create alerts here." />
      ) : (
        <ul className="space-y-4">
          {sortedAlerts.map((alert) => {
            const relatedComment = comments.find((comment) => comment.id === alert.commentId)

            return (
              <li key={alert.id}>
                <AlertCard
                  alert={alert}
                  comment={relatedComment}
                  onResolve={() => onResolveAlert(alert.id)}
                  onView={() => setViewedCommentId(relatedComment?.id ?? null)}
                />
              </li>
            )
          })}
        </ul>
      )}

      <CommentDetailModal comment={viewedComment} onClose={() => setViewedCommentId(null)} />
    </div>
  )
}
