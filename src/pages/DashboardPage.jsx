import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AlertTriangle, ArrowRight, MessageSquareText, ShieldAlert, TrendingUp } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatDateTime } from '../utils/format'
import { prefersReducedMotion } from '../utils/motion'
import { canAccess } from '../utils/roles'
import { ChartCard, LabelBadge, MetricCard, PageHeader, SeverityBadge, StatusBadge } from '../components/ui'

const legendText = (value) => <span className="text-slate-700">{value}</span>

export function DashboardPage({ stats, recentAlerts, recentComments, role }) {
  const animate = !prefersReducedMotion()
  const showAlerts = canAccess(role, '/alerts')
  const canOpenQueue = canAccess(role, '/comments')
  const total = stats.totalComments
  const toxicTotal = stats.severityCounts.Low + stats.severityCounts.Medium + stats.severityCounts.High
  const busiestDay = stats.timeline.reduce((best, day) => (day.comments > best.comments ? day : best), stats.timeline[0] ?? { time: '', comments: 0 })

  const toxicSplit = [
    { name: 'Toxic', value: stats.toxicComments, color: '#ef4444' },
    { name: 'Non-Toxic', value: stats.totalComments - stats.toxicComments, color: '#22c55e' },
  ]

  const severityDistribution = [
    { name: 'Low', value: stats.severityCounts.Low, color: '#22c55e' },
    { name: 'Medium', value: stats.severityCounts.Medium, color: '#f59e0b' },
    { name: 'High', value: stats.severityCounts.High, color: '#ef4444' },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        sampleData
        description="Track comment analysis volume, severity trends, and active security-style moderation alerts from a single operations view."
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total comments analyzed" value={stats.totalComments} helper="English and Roman Urdu together" icon={MessageSquareText} />
        <MetricCard label="Toxic comments" value={stats.toxicComments} helper={`${stats.toxicRate}% of processed comments`} icon={ShieldAlert} tone="red" />
        <MetricCard label="High severity alerts" value={stats.highSeverityAlerts} helper="Pending alerts that need review" icon={AlertTriangle} tone="amber" />
        <MetricCard label="Average toxicity score" value={`${stats.averageScore}%`} helper="Mean toxicity score of all analyzed comments" icon={TrendingUp} tone="emerald" />
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.25fr_0.85fr]">
        <ChartCard title="Comments per day (last 7 days)" subtitle="How many comments were analyzed each day">
          <div
            className="h-80"
            role="img"
            aria-label={`Line chart of comments analyzed per day over the last 7 days. The busiest day was ${busiestDay.time} with ${busiestDay.comments}.`}
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
              <LineChart data={stats.timeline}>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
                <XAxis dataKey="time" tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} allowDecimals={false} />
                <Tooltip />
                <Legend formatter={legendText} />
                <Line type="monotone" dataKey="comments" name="Comments" stroke="#0ea5e9" strokeWidth={3} dot={{ r: 4 }} isAnimationActive={animate} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Toxic vs non-toxic comments" subtitle="Share of all analyzed comments">
          <div
            className="h-80"
            role="img"
            aria-label={`Donut chart: ${stats.toxicComments} toxic and ${total - stats.toxicComments} non-toxic comments out of ${total}.`}
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
              <PieChart>
                <Pie data={toxicSplit} dataKey="value" nameKey="name" innerRadius={70} outerRadius={100} paddingAngle={4} isAnimationActive={animate}>
                  {toxicSplit.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend formatter={legendText} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </section>

      <section className={`grid gap-5 ${showAlerts ? 'xl:grid-cols-[0.95fr_1.05fr]' : ''}`}>
        <ChartCard title="Severity of toxic comments" subtitle="Low, medium and high severity among toxic comments only">
          <div
            className="h-56"
            role="img"
            aria-label={`Bar chart of ${toxicTotal} toxic comments by severity: ${stats.severityCounts.Low} low, ${stats.severityCounts.Medium} medium, ${stats.severityCounts.High} high.`}
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
              <BarChart data={severityDistribution}>
                <CartesianGrid stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="value" name="Toxic comments" radius={[10, 10, 0, 0]} isAnimationActive={animate}>
                  {severityDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        {showAlerts ? (
          <div className="premium-panel min-w-0 p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-950">Recent alerts</h2>
              <Link to="/alerts" className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-bold text-blue-700 hover:text-blue-800 sm:min-h-0">
                View all alerts
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            {recentAlerts.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-6 text-center text-sm text-slate-500">
                No alerts yet. High-severity toxic comments will show up here.
              </p>
            ) : (
              <ul className="space-y-4">
                {recentAlerts.map((alert) => (
                  <li key={alert.id}>
                    <Link
                      to="/alerts"
                      className="block rounded-xl border border-slate-200 bg-slate-50/80 p-4 transition-colors hover:bg-slate-100"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">{alert.id}</p>
                        <SeverityBadge severity={alert.severity} />
                        <StatusBadge status={alert.status} />
                      </div>
                      <p className="mt-2 break-words text-sm text-slate-600 [overflow-wrap:anywhere]">{alert.message}</p>
                      <p className="mt-2 text-xs text-slate-500">{formatDateTime(alert.createdAt)}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </section>

      <section>
        <div className="premium-panel p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-950">Recent analyzed comments</h2>
            <Link
              to={canOpenQueue ? '/comments' : '/history'}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-bold text-blue-700 hover:text-blue-800 sm:min-h-0"
            >
              {canOpenQueue ? 'Open moderation queue' : 'View prediction history'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          {recentComments.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-6 text-center text-sm text-slate-500">
              Nothing analyzed yet. Analyze a comment to see it here.
            </p>
          ) : (
            <ul className="grid gap-3 xl:grid-cols-3">
              {recentComments.map((comment) => (
                <li key={comment.id} className="min-w-0">
                  <Link
                    to={canOpenQueue ? '/comments' : `/history${comment.predictionId ? `?q=${encodeURIComponent(comment.predictionId)}` : ''}`}
                    state={canOpenQueue ? { selectedCommentId: comment.id } : undefined}
                    className={`block h-full min-w-0 rounded-xl border border-l-4 border-slate-200 bg-slate-50/80 p-4 transition-colors hover:bg-slate-100 ${
                      comment.severity === 'High'
                        ? 'border-l-red-500'
                        : comment.severity === 'Medium'
                          ? 'border-l-amber-500'
                          : 'border-l-emerald-500'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <LabelBadge label={comment.label} />
                      <SeverityBadge severity={comment.severity} />
                      <p className="ml-auto text-[0.7rem] font-extrabold uppercase tracking-[0.14em] text-slate-600">{comment.language}</p>
                    </div>
                    <p dir="auto" className="mt-3 line-clamp-4 break-words text-[0.95rem] font-medium leading-6 text-slate-700 [overflow-wrap:anywhere]">
                      {comment.content}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <StatusBadge status={comment.status} />
                      <span>{formatDateTime(comment.createdAt)}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  )
}
