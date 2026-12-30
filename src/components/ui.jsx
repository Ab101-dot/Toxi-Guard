import {
  AlertTriangle,
  BadgeCheck,
  BellRing,
  CheckCircle2,
  CircleAlert,
  Clock3,
  FileText,
  History,
  MessageSquareText,
  Search,
  ShieldCheck,
  ShieldEllipsis,
  Sparkles,
  UserRound,
  XCircle,
} from 'lucide-react'
import { Children, Fragment, cloneElement, isValidElement, useEffect, useId, useRef, useState } from 'react'
import { ResponsiveContainer } from 'recharts'
import { useModal } from '../hooks/useModal'
import { isMockMode } from '../services/api'
import { formatPercent, severityTone } from '../utils/analysis'
import { formatDateTime } from '../utils/format'

const badgeStyles = {
  high: 'border border-red-300 bg-red-50 text-red-800',
  medium: 'border border-amber-300 bg-amber-50 text-amber-800',
  low: 'border border-emerald-300 bg-emerald-50 text-emerald-800',
  neutral: 'border border-slate-300 bg-slate-100 text-slate-700',
}

const statusStyles = {
  Pending: 'border border-red-300 bg-red-50 text-red-800',
  Resolved: 'border border-emerald-300 bg-emerald-50 text-emerald-800',
  Reviewed: 'border border-blue-300 bg-blue-50 text-blue-800',
  Dismissed: 'border border-slate-300 bg-slate-100 text-slate-700',
  'Pending Review': 'border border-amber-400 bg-amber-50 text-amber-800',
  Active: 'border border-emerald-300 bg-emerald-50 text-emerald-800',
  Suspended: 'border border-red-300 bg-red-50 text-red-800',
}

const SAMPLE_DATA_HINT = 'This screen uses built-in sample data until the backend provides this endpoint.'

/** Small neutral pill shown in live mode on screens that still run on browser sample data. */
export function SampleDataPill({ className = '' }) {
  if (isMockMode()) return null
  return (
    <span
      title={SAMPLE_DATA_HINT}
      tabIndex={0}
      className={`inline-flex items-center rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600 ${className}`}
    >
      Sample data
      <span className="sr-only">. {SAMPLE_DATA_HINT}</span>
    </span>
  )
}

export function PageHeader({ title, description, action, sampleData = false }) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-700">
          Operations Center
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 tabIndex={-1} className="text-[1.65rem] font-extrabold tracking-tight text-slate-950 outline-none md:text-3xl">
            {title}
          </h1>
          {sampleData ? <SampleDataPill /> : null}
        </div>
        {description ? <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">{description}</p> : null}
      </div>
      {action}
    </div>
  )
}

export function MetricCard({ label, value, helper, icon: Icon, tone = 'cyan' }) {
  const toneMap = {
    cyan: 'from-cyan-500/18 to-cyan-400/0 text-cyan-700',
    red: 'from-red-500/16 to-red-400/0 text-red-700',
    amber: 'from-amber-400/18 to-amber-300/0 text-amber-700',
    emerald: 'from-emerald-400/18 to-emerald-300/0 text-emerald-700',
  }

  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_18px_38px_-30px_rgba(15,23,42,0.55)]">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-600">{label}</p>
          <p className="mt-3 text-3xl font-extrabold tracking-tight tabular-nums text-slate-950">{value}</p>
          <p className="mt-2 text-xs font-medium text-slate-600">{helper}</p>
        </div>
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${toneMap[tone]}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  )
}

export function SeverityBadge({ severity }) {
  const tone = severityTone(severity)
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold leading-none ${badgeStyles[tone]}`}>
      {severity}
    </span>
  )
}

export function LabelBadge({ label }) {
  const tone = label === 'Toxic' ? 'high' : 'low'
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold leading-none ${badgeStyles[tone]}`}>
      {label}
    </span>
  )
}

export function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold leading-none ${
        statusStyles[status] ?? statusStyles.Reviewed
      }`}
    >
      {status}
    </span>
  )
}

// Recharts logs a "width(-1) and height(-1)" warning while a ResponsiveContainer waits for its first
// measurement. Giving every container a starting size avoids it; the real size replaces it right away.
const CHART_START_SIZE = { width: 320, height: 320 }

function withChartStartSize(node) {
  return Children.map(node, (child) => {
    if (!isValidElement(child)) return child
    if (child.type === ResponsiveContainer) {
      return child.props.initialDimension ? child : cloneElement(child, { initialDimension: CHART_START_SIZE })
    }
    const walkable = typeof child.type === 'string' || child.type === Fragment
    return walkable && child.props.children ? cloneElement(child, undefined, withChartStartSize(child.props.children)) : child
  })
}

export function ChartCard({ title, subtitle, children, sampleData = false }) {
  const titleId = useId()

  return (
    <section aria-labelledby={titleId} className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_18px_38px_-30px_rgba(15,23,42,0.55)]">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id={titleId} className="text-lg font-bold text-slate-950">{title}</h2>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        </div>
        {sampleData ? <SampleDataPill className="shrink-0" /> : null}
      </div>
      <div className="min-w-0">{withChartStartSize(children)}</div>
    </section>
  )
}

export function AlertCard({ alert, comment, onResolve, onView }) {
  const isPending = alert.status === 'Pending'

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_14px_34px_-30px_rgba(15,23,42,0.55)]">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-950">
              <BellRing className="h-4 w-4 text-red-500" aria-hidden="true" />
              {alert.id}
            </div>
            <SeverityBadge severity={alert.severity} />
            <StatusBadge status={alert.status} />
          </div>
          <p className="text-sm font-medium text-slate-700 [overflow-wrap:anywhere]">{alert.message}</p>
          <p dir="auto" className="line-clamp-3 text-xs leading-5 text-slate-600 [overflow-wrap:anywhere]">
            {comment?.content ?? 'Related comment unavailable'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 md:justify-end">
          <button className="secondary-button" type="button" onClick={onView} disabled={!comment}>
            View
          </button>
          {isPending ? (
            <button className="primary-button" type="button" onClick={onResolve}>
              Resolve
            </button>
          ) : null}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs text-slate-600">
        <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
        {formatDateTime(alert.createdAt)}
      </div>
    </div>
  )
}

export function EmptyState({ title, description, icon: Icon = FileText }) {
  return (
    <div role="status" className="rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-10 text-center">
      <Icon className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
      <h3 className="mt-4 text-lg font-bold text-slate-900">{title}</h3>
      <p className="mt-2 text-sm text-slate-600">{description}</p>
    </div>
  )
}

export function LoadingState({ label = 'Loading...' }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm font-bold text-cyan-900">
      <div className="h-2.5 w-2.5 animate-pulse rounded-full bg-cyan-500"></div>
      {label}
    </div>
  )
}

const TOAST_DURATIONS = { success: 5000, info: 5000, warning: 6500, error: 8000 }

function ToastIcon({ type }) {
  if (type === 'success') return <CheckCircle2 className="h-5 w-5 text-emerald-500" aria-hidden="true" />
  if (type === 'error') return <XCircle className="h-5 w-5 text-red-500" aria-hidden="true" />
  if (type === 'warning') return <AlertTriangle className="h-5 w-5 text-amber-500" aria-hidden="true" />
  return <CircleAlert className="h-5 w-5 text-cyan-600" aria-hidden="true" />
}

// Each toast closes itself after a few seconds, but waits while the pointer or keyboard focus is on it.
function Toast({ toast, onDismiss }) {
  const [paused, setPaused] = useState(false)
  const dismissRef = useRef(onDismiss)

  useEffect(() => {
    dismissRef.current = onDismiss
  })

  useEffect(() => {
    if (paused) return undefined
    const timer = window.setTimeout(() => dismissRef.current(toast.id), TOAST_DURATIONS[toast.type] ?? TOAST_DURATIONS.info)
    return () => window.clearTimeout(timer)
  }, [paused, toast.id, toast.type])

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="toast-enter pointer-events-auto rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-[0_20px_48px_-28px_rgba(15,23,42,0.32)]"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 shrink-0">
          <ToastIcon type={toast.type} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900 [overflow-wrap:anywhere]">{toast.title}</p>
          <p className="mt-1 text-sm text-slate-600 [overflow-wrap:anywhere]">{toast.message}</p>
        </div>
        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          className="pressable -mr-2 -mt-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          aria-label="Dismiss notification"
        >
          <XCircle className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

// Two permanent live regions: errors interrupt, everything else waits its turn. Toasts themselves carry no live role.
export function ToastViewport({ toasts, onDismiss }) {
  const urgent = toasts.filter((toast) => toast.type === 'error')
  const calm = toasts.filter((toast) => toast.type !== 'error')

  return (
    <div className="pointer-events-none fixed inset-x-4 top-4 z-[60] flex flex-col sm:left-auto sm:w-96">
      <div role="status" className="flex flex-col gap-3 [&:not(:empty)]:pb-3">
        {calm.map((toast) => (
          <Toast key={toast.id} toast={toast} onDismiss={onDismiss} />
        ))}
      </div>
      <div role="alert" className="flex flex-col gap-3">
        {urgent.map((toast) => (
          <Toast key={toast.id} toast={toast} onDismiss={onDismiss} />
        ))}
      </div>
    </div>
  )
}

/** A non-modal popover anchored to its trigger. It is a labelled dialog so screen readers announce it. */
export function OverlayPanel({ open, id, label, className = '', children }) {
  if (!open) return null

  return (
    <div
      id={id}
      role="dialog"
      aria-label={label}
      className={`overlay-panel absolute right-0 top-[calc(100%+0.75rem)] z-40 rounded-xl border border-slate-200 bg-white shadow-[0_24px_64px_-36px_rgba(15,23,42,0.35)] ${className}`}
    >
      {children}
    </div>
  )
}

export function SearchResultsDropdown({ groups, onSelect }) {
  const hasResults = groups.some((group) => group.items.length > 0)

  return (
    <div className="w-full max-w-[34rem] p-3">
      {hasResults ? (
        <div className="space-y-3">
          {groups.map((group) =>
            group.items.length > 0 ? (
              <section key={group.label} aria-label={group.label}>
                <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-600">
                  {group.label}
                </p>
                <div className="space-y-1">
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-search-item
                      onClick={() => onSelect(item)}
                      className="flex min-h-11 w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-slate-50"
                    >
                      <div className="mt-0.5 shrink-0 rounded-lg bg-slate-100 p-2 text-slate-600">{iconForSearchResult(item.type)}</div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="line-clamp-2 min-w-0 text-sm font-semibold text-slate-900 [overflow-wrap:anywhere]">{item.title}</p>
                          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-600">
                            {item.type}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-sm text-slate-600 [overflow-wrap:anywhere]">{item.description}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            ) : null,
          )}
        </div>
      ) : (
        <div role="status" className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center">
          <Search className="h-5 w-5 text-slate-500" aria-hidden="true" />
          <p className="mt-3 text-sm font-bold text-slate-800">No matching records found.</p>
          <p className="mt-1 text-sm text-slate-600">Try a comment ID, alert ID, user name, or keyword.</p>
        </div>
      )}
    </div>
  )
}

export function NotificationDropdown({ notifications, unreadCount, totalCount = notifications.length, canViewAlerts = true, onMarkAllRead, onSelect, onViewAllAlerts }) {
  return (
    <div className="w-full p-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-2 pb-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">Notifications</p>
          <p className="text-xs text-slate-600"><span className="tabular-nums">{unreadCount}</span> unread {unreadCount === 1 ? 'update' : 'updates'}</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onMarkAllRead}
            disabled={unreadCount === 0}
            className="inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-semibold text-slate-600 transition-colors hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:text-slate-600 sm:min-h-8"
          >
            Mark all as read
          </button>
          {canViewAlerts ? (
            <button type="button" onClick={onViewAllAlerts} className="inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-semibold text-blue-700 transition-colors hover:text-blue-800 sm:min-h-8">
              View all alerts
            </button>
          ) : null}
        </div>
      </div>
      {notifications.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center text-sm text-slate-600">
          You're all caught up. New activity shows up here.
        </p>
      ) : (
        <div className="max-h-[26rem] space-y-2 overflow-y-auto pr-1">
          {notifications.map((notification) => (
            <button
              key={notification.id}
              type="button"
              onClick={() => onSelect(notification)}
              className="flex min-h-11 w-full items-start gap-3 rounded-xl border border-slate-200 px-3 py-3 text-left transition-colors hover:bg-slate-50"
            >
              <div className={`mt-0.5 shrink-0 rounded-lg p-2 ${notification.read ? 'bg-slate-100 text-slate-600' : 'bg-blue-50 text-blue-700'}`}>
                {iconForNotification(notification.type)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-900">
                    {notification.title}
                    {!notification.read ? <span className="sr-only"> (unread)</span> : null}
                  </p>
                  {!notification.read ? <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-blue-600"></span> : null}
                </div>
                <p className="mt-1 text-sm text-slate-600 [overflow-wrap:anywhere]">{notification.description}</p>
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-xs text-slate-600">{notification.timestamp}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                    {notification.status}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
      {totalCount > notifications.length ? (
        <p className="px-2 pt-3 text-xs text-slate-600">
          Showing the latest <span className="tabular-nums">{notifications.length}</span> of <span className="tabular-nums">{totalCount}</span> notifications.
        </p>
      ) : null}
    </div>
  )
}

export function ProfileDropdown({ user, onProfile, onSettings, onSignOut }) {
  return (
    <div className="w-full p-3">
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <p className="text-sm font-semibold text-slate-900 [overflow-wrap:anywhere]">{user.name}</p>
        <p className="mt-1 text-sm text-slate-600">{user.role}</p>
        <p className="mt-2 text-sm text-slate-600 [overflow-wrap:anywhere]">{user.email}</p>
      </div>
      <div className="mt-3 space-y-1">
        {onProfile ? (
          <button type="button" onClick={onProfile} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50">
            <UserRound className="h-4 w-4 text-slate-500" aria-hidden="true" />
            Manage users
          </button>
        ) : null}
        {onSettings ? (
          <button type="button" onClick={onSettings} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50">
            <ShieldEllipsis className="h-4 w-4 text-slate-500" aria-hidden="true" />
            Settings
          </button>
        ) : null}
      </div>
      <div className={`${onProfile || onSettings ? 'mt-3 border-t border-slate-200 pt-3' : ''}`}>
        <button
          type="button"
          onClick={onSignOut}
          className="flex min-h-11 w-full items-center gap-3 rounded-xl bg-red-50 px-3 py-3 text-sm font-bold text-red-700 transition-colors hover:bg-red-100"
        >
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  )
}

export function FilterBar({ filters, activeFilter, onFilterChange, extra, label = 'Filter' }) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {filters.map((filter) => (
          <button
            key={filter}
            type="button"
            aria-pressed={activeFilter === filter}
            className={`pressable min-h-11 rounded-lg px-3.5 py-2 text-sm font-bold sm:min-h-10 ${
              activeFilter === filter
                ? 'bg-slate-950 text-white'
                : 'bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50'
            }`}
            onClick={() => onFilterChange(filter)}
          >
            {filter}
          </button>
        ))}
      </div>
      {extra}
    </div>
  )
}

/**
 * Wide table in a scroll area that keyboard users can focus and scroll.
 * `label` names the table for screen readers; `className` adjusts the table (for example its minimum width).
 */
export function DataTable({ columns, rows, renderRow, label, className = 'min-w-[1120px]' }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_18px_38px_-30px_rgba(15,23,42,0.55)]">
      <div role="region" aria-label={label ? `${label} (scrollable)` : 'Table (scrollable)'} tabIndex={0} className="overflow-x-auto">
        <table aria-label={label} className={`${className} text-left`}>
          <thead className="bg-slate-50">
            <tr>
              {columns.map((column) => (
                <th key={column} scope="col" className="px-5 py-4 text-[0.7rem] font-extrabold uppercase tracking-[0.14em] text-slate-600">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.map(renderRow)}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/** Comment detail as a real dialog: labelled, Escape and backdrop close it, focus is trapped and restored. */
export function CommentDetailModal({ comment, onClose }) {
  const panelRef = useRef(null)
  const titleId = useId()

  useModal(Boolean(comment), panelRef, onClose)

  if (!comment) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="drawer-scrim absolute inset-0 bg-slate-950/45" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl outline-none sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-700">
              Comment Detail
            </p>
            <h2 id={titleId} className="mt-2 text-2xl font-extrabold text-slate-950 [overflow-wrap:anywhere]">{comment.id}</h2>
          </div>
          <button type="button" className="secondary-button shrink-0" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <InfoCard title="Content" value={comment.content} icon={FileText} className="md:col-span-2" multiline />
          <InfoCard
            title="Prediction"
            value={`${comment.label} • ${formatPercent(comment.toxicityScore)} • ${comment.model}`}
            icon={ShieldCheck}
          />
          <InfoCard title="Language" value={comment.language} icon={FileText} />
          <InfoCard title="Timeline" value={formatDateTime(comment.createdAt)} icon={Clock3} />
          {comment.predictionId ? <InfoCard title="Prediction ID" value={comment.predictionId} icon={ShieldCheck} /> : null}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <SeverityBadge severity={comment.severity} />
          <LabelBadge label={comment.label} />
          <StatusBadge status={comment.status} />
        </div>
      </div>
    </div>
  )
}

function InfoCard({ title, value, icon: Icon, className = '', multiline = false }) {
  return (
    <div className={`min-w-0 rounded-xl border border-slate-200 bg-slate-50/80 p-4 ${className}`}>
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
        <Icon className="h-4 w-4 text-cyan-600" aria-hidden="true" />
        {title}
      </div>
      <p dir={multiline ? 'auto' : undefined} className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-600 [overflow-wrap:anywhere]">{value}</p>
    </div>
  )
}

function iconForSearchResult(type) {
  if (type === 'Comment') return <MessageSquareText className="h-4 w-4" />
  if (type === 'History') return <History className="h-4 w-4" />
  if (type === 'Alert') return <BellRing className="h-4 w-4" />
  return <UserRound className="h-4 w-4" />
}

function iconForNotification(type) {
  if (type === 'alert') return <AlertTriangle className="h-4 w-4" />
  if (type === 'comment') return <MessageSquareText className="h-4 w-4" />
  if (type === 'report') return <Sparkles className="h-4 w-4" />
  if (type === 'resolved') return <BadgeCheck className="h-4 w-4" />
  return <CircleAlert className="h-4 w-4" />
}
