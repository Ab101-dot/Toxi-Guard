import '@fontsource/manrope/400.css'
import '@fontsource/manrope/500.css'
import '@fontsource/manrope/700.css'
import '@fontsource/manrope/800.css'
import '@fontsource/jetbrains-mono/500.css'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AppLayout } from './layouts/AppLayout'
import { LoginPage } from './pages/LoginPage'
import { DashboardPage } from './pages/DashboardPage'
import { AnalyzePage } from './pages/AnalyzePage'
import { HistoryPage } from './pages/HistoryPage'
import { ModelsPage } from './pages/ModelsPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { CommentsPage } from './pages/CommentsPage'
import { AlertsPage } from './pages/AlertsPage'
import { ReportsPage } from './pages/ReportsPage'
import { UsersPage } from './pages/UsersPage'
import { LogsPage } from './pages/LogsPage'
import { SettingsPage } from './pages/SettingsPage'
import { useTheme } from './hooks/useTheme'
import { RequireRole } from './components/RequireRole'
import { ToastViewport } from './components/ui'
import { useHealth } from './hooks/useHealth'
import { defaultSettings, initialAlerts, initialComments, initialLogs, initialNotifications, initialUsers } from './data/mockData'
import { UNAUTHORIZED_EVENT, login, logout, setMockOffline, signup, updateAlertStatus } from './services/api'
import { ApiError, friendlyMessage } from './services/errors'
import { clearSession, isSessionExpired, isValidSession, loadSession, loadSettings, saveSession, saveSettings } from './services/session'
import { formatDateTime, localDayKey, relativeTime } from './utils/format'
import { canAccess } from './utils/roles'

// Short sequential IDs (CMT-1007, ALT-504) continue from the highest seed number, so they never collide.
const seedNumber = (items, prefix) =>
  items.reduce((highest, item) => {
    const match = String(item.id).match(new RegExp(`^${prefix}-(\\d+)$`))
    return match ? Math.max(highest, Number(match[1])) : highest
  }, 0)
const idCounters = {
  CMT: seedNumber(initialComments, 'CMT'),
  ALT: seedNumber(initialAlerts, 'ALT'),
  LOG: seedNumber(initialLogs, 'LOG'),
  NTF: seedNumber(initialNotifications, 'NTF'),
}
const nextId = (prefix) => `${prefix}-${(idCounters[prefix] += 1)}`

// Toasts are never shown by ID, so a plain counter is enough for them.
let toastCounter = 0

const NOTIFICATION_LIMIT = 50
const LOG_LIMIT = 200

const PAGE_TITLES = {
  '/login': 'Sign in',
  '/dashboard': 'Dashboard',
  '/analyze': 'Analyze Comment',
  '/history': 'Prediction History',
  '/comments': 'Moderation Queue',
  '/alerts': 'Alerts',
  '/reports': 'Reports',
  '/users': 'Users',
  '/logs': 'Activity Logs',
  '/models': 'Models',
  '/settings': 'Settings',
}

/** Comments per day for the last 7 days (today last), counted from the comments' own dates. */
function commentsPerDay(comments, now = new Date()) {
  const counts = new Map()
  for (const comment of comments) {
    const key = localDayKey(comment.createdAt)
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - index))
    const key = localDayKey(day)
    const weekday = day.toLocaleDateString('en-US', { weekday: 'short' })
    return { time: `${weekday} ${day.getDate()}`, comments: counts.get(key) ?? 0 }
  })
}

// After sign-in, go back to the page the person asked for (never to another site or the login page).
const safeRedirect = (from) =>
  typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/login') ? from : '/dashboard'

function ProtectedLayout({ authenticated, ...props }) {
  const location = useLocation()

  if (!authenticated) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
  }

  return <AppLayout {...props} />
}

function App() {
  const location = useLocation()
  const navigate = useNavigate()
  // loadSession only returns a valid session saved under the current mode (mock or live).
  const [session, setSession] = useState(() => loadSession())
  const currentUser = isValidSession(session) ? session.user : null
  const [theme, setTheme] = useTheme()
  const health = useHealth()
  const [comments, setComments] = useState(initialComments)
  const [alerts, setAlerts] = useState(initialAlerts)
  const [users, setUsers] = useState(initialUsers)
  const [logs, setLogs] = useState(initialLogs)
  // Saved settings drive the app. Edits on the Settings page stay a draft until they are saved.
  const [savedSettings, setSavedSettings] = useState(() => loadSettings(defaultSettings))
  const [draftSettings, setDraftSettings] = useState(null)
  const [draftPath, setDraftPath] = useState(location.pathname)
  const [notifications, setNotifications] = useState(initialNotifications)
  const [now, setNow] = useState(() => Date.now())
  const [searchQuery, setSearchQuery] = useState('')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [toasts, setToasts] = useState([])
  const usersRef = useRef(users)

  // Leaving the Settings page drops edits that were never saved.
  if (draftPath !== location.pathname) {
    setDraftPath(location.pathname)
    if (draftSettings) setDraftSettings(null)
  }

  useEffect(() => {
    usersRef.current = users
  }, [users])

  useEffect(() => {
    document.title = `ToxiGuard AI | ${PAGE_TITLES[location.pathname] ?? 'Page not found'}`
  }, [location.pathname])

  // Notification times ("5 min ago") refresh once a minute.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const showToast = useCallback((title, message, type = 'info') => {
    const id = `toast-${(toastCounter += 1)}`
    // An identical toast already on screen is replaced, so repeating an action restarts the timer
    // instead of going unnoticed (and React StrictMode's double effects still show one toast).
    setToasts((current) => [
      ...current.filter((toast) => !(toast.title === title && toast.message === message)),
      { id, title, message, type },
    ])
  }, [])

  const dismissToast = useCallback((toastId) => {
    setToasts((current) => current.filter((toast) => toast.id !== toastId))
  }, [])

  // A live call came back 401: api.js already cleared the saved session, so sign out here.
  const signedInRef = useRef(false)
  useEffect(() => {
    signedInRef.current = Boolean(currentUser)
  }, [currentUser])
  useEffect(() => {
    const onUnauthorized = () => {
      if (!signedInRef.current) return
      signedInRef.current = false
      setSession(null)
      showToast('Signed out', 'Your session has expired. Sign in again.', 'warning')
      navigate('/login')
    }
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
    // Sign out when the refresh token has run out, even if no request is made.
    const timer = window.setInterval(() => {
      if (!isSessionExpired()) return
      clearSession()
      onUnauthorized()
    }, 15_000)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
    }
  }, [navigate, showToast])

  const addNotification = ({ title, description, status, type, route }) => {
    if (!savedSettings.inAppNotifications) return
    setNotifications((current) =>
      [
        {
          id: nextId('NTF'),
          title,
          description,
          createdAt: Date.now(),
          status,
          read: false,
          type,
          route,
        },
        ...current,
      ].slice(0, NOTIFICATION_LIMIT),
    )
  }

  const addLog = (type, actor, message) => {
    setLogs((current) =>
      [{ id: nextId('LOG'), type, actor, message, timestamp: formatDateTime(new Date()) }, ...current].slice(0, LOG_LIMIT),
    )
  }

  const stats = useMemo(() => {
    const toxicComments = comments.filter((comment) => comment.label === 'Toxic')
    const highSeverityAlerts = alerts.filter((alert) => alert.severity === 'High' && alert.status === 'Pending').length
    const total = comments.length
    const averageScore = total ? comments.reduce((sum, comment) => sum + comment.toxicityScore, 0) / total : 0

    return {
      totalComments: total,
      toxicComments: toxicComments.length,
      toxicRate: total ? Math.round((toxicComments.length / total) * 100) : 0,
      highSeverityAlerts,
      averageScore: Math.round(averageScore * 100),
      // Severity only means something for toxic comments, so non-toxic ones are not counted.
      severityCounts: {
        Low: toxicComments.filter((comment) => comment.severity === 'Low').length,
        Medium: toxicComments.filter((comment) => comment.severity === 'Medium').length,
        High: toxicComments.filter((comment) => comment.severity === 'High').length,
      },
      languageCounts: {
        English: comments.filter((comment) => comment.language === 'English').length,
        'Roman Urdu': comments.filter((comment) => comment.language === 'Roman Urdu').length,
      },
      modelCounts: comments.reduce((counts, comment) => {
        counts[comment.model] = (counts[comment.model] ?? 0) + 1
        return counts
      }, {}),
      timeline: commentsPerDay(comments),
    }
  }, [alerts, comments])

  const role = currentUser?.role

  const searchGroups = useMemo(() => {
    const raw = searchQuery.trim()
    const query = raw.toLowerCase()
    if (!query) return []

    const matches = (values) => values.some((value) => String(value ?? '').toLowerCase().includes(query))

    // Everyone can search prediction history, so a search always has somewhere useful to go.
    const historyItems = [
      {
        id: 'history-search',
        type: 'History',
        title: `Search prediction history for “${raw}”`,
        description: 'See every analyzed text and document that matches.',
        route: `/history?q=${encodeURIComponent(raw)}`,
      },
    ]

    const commentItems = (canAccess(role, '/comments') ? comments : [])
      .filter((comment) => matches([comment.id, comment.predictionId, comment.content, comment.language, comment.label]))
      .slice(0, 4)
      .map((comment) => ({
        id: comment.id,
        type: 'Comment',
        title: comment.id,
        description: comment.content,
        route: '/comments',
        state: { selectedCommentId: comment.id },
      }))

    const alertItems = (canAccess(role, '/alerts') ? alerts : [])
      .filter((alert) => matches([alert.id, alert.message, alert.status, alert.severity]))
      .slice(0, 4)
      .map((alert) => ({
        id: alert.id,
        type: 'Alert',
        title: alert.id,
        description: alert.message,
        route: '/alerts',
      }))

    const userItems = (canAccess(role, '/users') ? users : [])
      .filter((user) => matches([user.id, user.name, user.email, user.role]))
      .slice(0, 4)
      .map((user) => ({
        id: user.id,
        type: 'User',
        title: user.name,
        description: `${user.email} • ${user.role}`,
        route: '/users',
      }))

    return [
      { label: 'Prediction history', items: historyItems },
      { label: 'Comments', items: commentItems },
      { label: 'Alerts', items: alertItems },
      { label: 'Users', items: userItems },
    ]
  }, [alerts, comments, role, searchQuery, users])

  // People only see notifications for pages they can open.
  const visibleNotifications = useMemo(
    () =>
      notifications
        .filter((notification) => canAccess(role, notification.route))
        .map((notification) => ({
          ...notification,
          timestamp: notification.createdAt ? relativeTime(notification.createdAt, now) : notification.timestamp,
        })),
    [notifications, now, role],
  )
  const unreadNotificationCount = visibleNotifications.filter((notification) => !notification.read).length

  const startSession = (next, greeting) => {
    if (!isValidSession(next)) {
      throw new ApiError({ code: 'UNKNOWN', message: 'Sign-in failed: the server returned an incomplete account.' })
    }
    saveSession(next)
    setSession(next)
    showToast('Signed in', `${greeting}, ${next.user.name.split(' ')[0]}.`, 'success')
    navigate(safeRedirect(location.state?.from), { replace: true })
  }

  const handleLogin = async (email, password) => startSession(await login(email, password), 'Welcome back')
  const handleSignup = async (name, email, password) => startSession(await signup(name, email, password), 'Welcome')

  // Safety net: a session without a known role can never reach a page, so sign out instead of redirecting in circles.
  const handleInvalidSession = () => {
    clearSession()
    setSession(null)
    navigate('/login', { replace: true })
  }

  const handleLogout = () => {
    logout(loadSession()?.refreshToken)
    clearSession()
    // The "simulate offline" demo switch should not outlive the session that turned it on.
    setMockOffline(false)
    setSession(null)
    setSearchQuery('')
    setMobileOpen(false)
    showToast('Signed out', 'You have been signed out.', 'success')
    navigate('/login')
  }

  const handlePredictionComplete = (prediction, { text, language }) => {
    const score = prediction.toxicityScore
    const toxic = prediction.label === 'Toxic'
    const high = savedSettings.highSeverityThreshold / 100
    const medium = savedSettings.mediumSeverityThreshold / 100
    const percent = Math.round(score * 100)
    // The saved thresholds decide how serious a toxic comment is, what happens to it and whether it raises an alert.
    const severity = toxic ? (score >= high ? 'High' : score >= medium ? 'Medium' : 'Low') : prediction.severity
    const newComment = {
      id: nextId('CMT'),
      predictionId: prediction.predictionId,
      userId: currentUser?.id ?? 'USR-02',
      content: text,
      language,
      model: prediction.model.name,
      label: prediction.label,
      toxicityScore: score,
      severity,
      status: toxic && score >= medium ? 'Pending Review' : 'Reviewed',
      createdAt: formatDateTime(prediction.createdAt),
    }

    setComments((current) => [newComment, ...current])
    addLog('Comment submitted', currentUser?.name ?? 'System', `Comment ${newComment.id} submitted for automated analysis.`)
    addLog('Prediction completed', prediction.model.name, `Prediction ${prediction.predictionId} completed with a toxicity score of ${percent}%.`)
    addNotification({
      title: toxic ? 'New toxic comment detected' : 'Comment analyzed',
      description: `${newComment.id} was analyzed with a toxicity score of ${percent}%.`,
      status: prediction.label,
      type: 'comment',
      route: '/comments',
    })

    if (toxic && score >= high) {
      const newAlert = {
        id: nextId('ALT'),
        predictionId: prediction.predictionId,
        commentId: newComment.id,
        severity: 'High',
        message: 'High-risk toxic comment detected and queued for escalation.',
        status: 'Pending',
        createdAt: formatDateTime(prediction.createdAt),
      }
      setAlerts((current) => [newAlert, ...current])
      addLog('Alert generated', 'ToxiGuard AI', `Alert ${newAlert.id} generated for high-severity comment ${newComment.id}.`)
      addNotification({
        title: 'High severity alert generated',
        description: `${newAlert.id} was created for comment ${newComment.id}.`,
        status: 'High',
        type: 'alert',
        route: '/alerts',
      })
      showToast('High severity detected', 'An alert was generated for the new toxic comment.', 'warning')
    } else {
      showToast('Analysis complete', `${newComment.id} was added to the analysis history.`, 'success')
    }

    // Hand back the prediction with the severity the saved thresholds gave it, so the result card matches the queue.
    return { ...prediction, severity }
  }

  const updateCommentStatus = (commentId, status) => {
    setComments((current) => current.map((comment) => (comment.id === commentId ? { ...comment, status } : comment)))
  }

  const handleResolveAlert = async (alertId) => {
    try {
      await updateAlertStatus(alertId, 'Resolved')
    } catch (err) {
      showToast('Could not resolve alert', friendlyMessage(err), 'error')
      return
    }
    setAlerts((current) =>
      current.map((alert) => (alert.id === alertId ? { ...alert, status: 'Resolved' } : alert)),
    )
    addLog('Alert resolved', currentUser?.name ?? 'Moderator', `Alert ${alertId} marked as resolved.`)
    addNotification({
      title: 'Alert resolved',
      description: `${alertId} was marked as resolved.`,
      status: 'Resolved',
      type: 'resolved',
      route: '/alerts',
    })
    showToast('Alert resolved', `${alertId} marked as resolved.`, 'success')
  }

  const handleMarkReviewed = (commentId) => {
    updateCommentStatus(commentId, 'Reviewed')
    addLog('Comment reviewed', currentUser?.name ?? 'Moderator', `Comment ${commentId} marked as reviewed.`)
    addNotification({
      title: 'Comment marked reviewed',
      description: `${commentId} was marked as reviewed from the moderation queue.`,
      status: 'Reviewed',
      type: 'comment',
      route: '/comments',
    })
    showToast('Comment reviewed', `${commentId} moved to reviewed status.`, 'success')
  }

  const handleDismissComment = (commentId) => {
    updateCommentStatus(commentId, 'Dismissed')
    addLog('Comment dismissed', currentUser?.name ?? 'Moderator', `Comment ${commentId} dismissed from the moderation queue.`)
    showToast('Comment dismissed', `${commentId} dismissed.`, 'info')
  }

  // The Users page changes roles through this wrapper so every change lands in the activity log.
  const handleUsersChange = (updater) => {
    const previous = usersRef.current
    const next = typeof updater === 'function' ? updater(previous) : updater
    usersRef.current = next
    setUsers(next)
    for (const user of next) {
      const before = previous.find((item) => item.id === user.id)
      if (before && before.role !== user.role) {
        addLog('Role changed', currentUser?.name ?? 'Admin', `${user.name}'s role changed from ${before.role} to ${user.role}.`)
      }
    }
  }

  const handleReportGenerated = (report) => {
    const actor = currentUser?.name ?? 'System'
    addLog('Report generated', actor, `Report ${report.id} (${report.type}) generated.`)
    addNotification({
      title: 'Report generated',
      description: `${report.id} was added to Reports & Analytics.`,
      status: 'Info',
      type: 'report',
      route: '/reports',
    })
    showToast('Report generated', `${report.id} is ready in Reports & Analytics.`, 'success')
  }

  const handleDenied = () => {
    showToast('Access denied', "You don't have access to that page.", 'warning')
  }

  const handleSearchSelect = (item) => {
    setSearchQuery('')
    navigate(item.route, item.state ? { state: item.state } : undefined)
  }

  const handleNotificationSelect = (notification) => {
    setNotifications((current) =>
      current.map((item) => (item.id === notification.id ? { ...item, read: true } : item)),
    )
    navigate(notification.route)
  }

  const handleMarkNotificationsRead = () => {
    // Only the notifications this person can see are marked, so hidden ones keep their state.
    setNotifications((current) =>
      current.map((notification) => (canAccess(role, notification.route) ? { ...notification, read: true } : notification)),
    )
  }

  const settingsEdits = draftSettings ?? savedSettings

  const handleSettingChange = (key, value) => {
    setDraftSettings((current) => ({ ...(current ?? savedSettings), [key]: value }))
  }

  // Used directly as a click handler, so it takes no arguments and saves the current edits.
  const handleSettingsSave = () => {
    const next = draftSettings ?? savedSettings
    const valid =
      next.mediumSeverityThreshold < next.highSeverityThreshold &&
      Array.isArray(next.languageSupport) &&
      next.languageSupport.length > 0
    // The page already blocks invalid values; this keeps a bad save out of storage regardless.
    if (!valid) return false
    setSavedSettings(next)
    saveSettings(next)
    setDraftSettings(null)
    showToast('Settings saved', 'Your preferences are saved on this device.', 'success')
    return true
  }

  const guard = (path, element) => (
    <RequireRole role={role} path={path} onDenied={handleDenied} onInvalidRole={handleInvalidSession}>
      {element}
    </RequireRole>
  )


  return (
    <>
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />

      <Routes>
        <Route
          path="/login"
          element={currentUser ? <Navigate to={safeRedirect(location.state?.from)} replace /> : <LoginPage onLogin={handleLogin} onSignup={handleSignup} />}
        />

        <Route
          element={
            <ProtectedLayout
              authenticated={Boolean(currentUser)}
              user={currentUser}
              health={health}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSearchSelect={handleSearchSelect}
              searchGroups={searchGroups}
              notificationCount={unreadNotificationCount}
              notifications={visibleNotifications.slice(0, 6)}
              notificationTotal={visibleNotifications.length}
              onNotificationSelect={handleNotificationSelect}
              onMarkNotificationsRead={handleMarkNotificationsRead}
              onViewAllAlerts={() => navigate('/alerts')}
              onLogout={handleLogout}
              mobileOpen={mobileOpen}
              onMobileToggle={() => setMobileOpen((current) => !current)}
              onMobileClose={() => setMobileOpen(false)}
            />
          }
        >
          <Route
            path="/dashboard"
            element={guard(
              '/dashboard',
              <DashboardPage role={role} stats={stats} recentAlerts={alerts.slice(0, 3)} recentComments={comments.slice(0, 3)} />,
            )}
          />
          <Route
            path="/analyze"
            element={guard(
              '/analyze',
              <AnalyzePage
                defaultModelId={savedSettings.modelPreference}
                onPredictionComplete={handlePredictionComplete}
              />,
            )}
          />
          <Route path="/history" element={guard('/history', <HistoryPage />)} />
          <Route
            path="/comments"
            element={guard(
              '/comments',
              <CommentsPage comments={comments} onMarkReviewed={handleMarkReviewed} onDismiss={handleDismissComment} />,
            )}
          />
          <Route
            path="/alerts"
            element={guard('/alerts', <AlertsPage alerts={alerts} comments={comments} onResolveAlert={handleResolveAlert} />)}
          />
          <Route
            path="/reports"
            element={guard('/reports', <ReportsPage stats={stats} currentUser={currentUser} onReportGenerated={handleReportGenerated} />)}
          />
          <Route
            path="/users"
            element={guard('/users', <UsersPage users={users} currentUser={currentUser} onUsersChange={handleUsersChange} onNotify={showToast} />)}
          />
          <Route path="/models" element={guard('/models', <ModelsPage />)} />
          <Route path="/logs" element={guard('/logs', <LogsPage logs={logs} />)} />
          <Route
            path="/settings"
            element={guard(
              '/settings',
              <SettingsPage
                settings={settingsEdits}
                health={health}
                onNotify={showToast}
                onChange={handleSettingChange}
                onSave={handleSettingsSave}
                role={role}
                theme={theme}
                onThemeChange={setTheme}
              />,
            )}
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        <Route path="/" element={<Navigate to={currentUser ? '/dashboard' : '/login'} replace />} />
      </Routes>
    </>
  )
}

export default App
