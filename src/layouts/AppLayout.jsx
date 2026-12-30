import {
  Activity,
  BarChart3,
  Bell,
  BellRing,
  BrainCircuit,
  ChevronDown,
  History,
  LayoutDashboard,
  Menu,
  MessageSquareWarning,
  Search,
  SearchCheck,
  Settings,
  Shield,
  Users,
  WifiOff,
  X,
} from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ErrorBoundary } from '../components/ErrorBoundary'
import { HealthIndicator } from '../components/HealthIndicator'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { useModal } from '../hooks/useModal'
import { NotificationDropdown, OverlayPanel, ProfileDropdown, SearchResultsDropdown } from '../components/ui'
import { getApiBaseUrl, isMockMode } from '../services/api'
import { DEFAULT_MESSAGES } from '../services/errors'
import { canAccess } from '../utils/roles'

const navigation = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { label: 'Analyze Comment', path: '/analyze', icon: SearchCheck },
  { label: 'Prediction History', path: '/history', icon: History },
  { label: 'Moderation Queue', path: '/comments', icon: MessageSquareWarning },
  { label: 'Alerts', path: '/alerts', icon: BellRing },
  { label: 'Reports', path: '/reports', icon: BarChart3 },
  { label: 'Users', path: '/users', icon: Users },
  { label: 'Activity Logs', path: '/logs', icon: Activity },
  { label: 'Models', path: '/models', icon: BrainCircuit },
  { label: 'Settings', path: '/settings', icon: Settings },
]

export function AppLayout({
  user,
  health,
  searchQuery,
  onSearchChange,
  onSearchSelect,
  searchGroups,
  notificationCount,
  notifications,
  notificationTotal,
  onNotificationSelect,
  onMarkNotificationsRead,
  onViewAllAlerts,
  onLogout,
  mobileOpen,
  onMobileToggle,
  onMobileClose,
}) {
  const navigate = useNavigate()
  const { pathname, hash } = useLocation()
  const [activeDropdown, setActiveDropdown] = useState(null)
  const searchRef = useRef(null)
  const searchInputRef = useRef(null)
  const searchPanelRef = useRef(null)
  const bellRef = useRef(null)
  const bellButtonRef = useRef(null)
  const profileRef = useRef(null)
  const profileButtonRef = useRef(null)
  const sidebarRef = useRef(null)
  const closeMenuRef = useRef(null)
  const skipMenuRestoreRef = useRef(false)
  const mainRef = useRef(null)
  const hasNavigated = useRef(false)
  const searchPanelId = useId()
  const bellPanelId = useId()
  const profilePanelId = useId()

  // Below 768px the sidebar is an off-canvas menu; from 768px up it is always on screen.
  const isDesktop = useMediaQuery('(min-width: 48rem)')
  const menuOpen = mobileOpen && !isDesktop
  const menuHidden = !isDesktop && !mobileOpen

  const triggers = {
    search: searchInputRef,
    notifications: bellButtonRef,
    profile: profileButtonRef,
  }

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (
        searchRef.current?.contains(event.target) ||
        bellRef.current?.contains(event.target) ||
        profileRef.current?.contains(event.target)
      ) {
        return
      }
      setActiveDropdown(null)
    }

    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [])

  useEffect(() => {
    if (!activeDropdown) return undefined
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return
      triggers[activeDropdown]?.current?.focus()
      setActiveDropdown(null)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
    // triggers only holds refs, which never change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDropdown])

  // The phone menu behaves like a dialog: focus moves in and stays in, Escape closes it, focus goes back to the menu button.
  useModal(menuOpen, sidebarRef, onMobileClose, { initialFocus: closeMenuRef, skipRestore: skipMenuRestoreRef })

  // New page: start at the top and put focus on the page heading so keyboard and screen reader users land on it.
  useEffect(() => {
    if (!hasNavigated.current) {
      hasNavigated.current = true
      return
    }
    if (hash) {
      const target = document.getElementById(decodeURIComponent(hash.slice(1)))
      if (target) {
        target.scrollIntoView()
        return
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    const heading = mainRef.current?.querySelector('h1')
    ;(heading ?? mainRef.current)?.focus({ preventScroll: true })
  }, [pathname, hash])

  const handleSearchFocus = () => {
    if (searchQuery.trim()) {
      setActiveDropdown('search')
    }
  }

  const handleSearchChange = (value) => {
    onSearchChange(value)
    setActiveDropdown(value.trim() ? 'search' : null)
  }

  const searchItems = () => [...(searchPanelRef.current?.querySelectorAll('[data-search-item]') ?? [])]

  const handleSearchKeyDown = (event) => {
    if (event.key === 'ArrowDown' && activeDropdown === 'search') {
      event.preventDefault()
      searchItems()[0]?.focus()
    }
  }

  const handleSearchPanelKeyDown = (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const items = searchItems()
    const index = items.indexOf(document.activeElement)
    if (event.key === 'ArrowDown') items[Math.min(index + 1, items.length - 1)]?.focus()
    else if (index <= 0) searchInputRef.current?.focus()
    else items[index - 1]?.focus()
  }

  // Tabbing out of a dropdown closes it. A null relatedTarget (clicks in Safari) is ignored on purpose.
  const closeOnBlurOutside = (event) => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setActiveDropdown(null)
  }

  const visibleNavigation = navigation.filter((item) => canAccess(user.role, item.path))
  const mock = isMockMode()
  const offline = Boolean(health.error) || (health.health !== null && !health.health.online)
  const canSearchComments = canAccess(user.role, '/comments')
  const canSearchUsers = canAccess(user.role, '/users')
  const searchLabel = canSearchUsers
    ? 'Search comments, alerts, users...'
    : canSearchComments
      ? 'Search comments and alerts...'
      : 'Search prediction history...'

  const isSearchOpen = activeDropdown === 'search' && Boolean(searchQuery.trim())

  return (
    <div className="min-h-screen bg-[#F3F6FA]">
      <a
        href="#main-content"
        onClick={(event) => {
          event.preventDefault()
          mainRef.current?.focus()
          mainRef.current?.scrollIntoView()
        }}
        className="sr-only z-[70] rounded-lg bg-white px-4 py-3 text-sm font-bold text-blue-800 shadow-lg focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to main content
      </a>
      <div className="flex min-h-screen">
        <aside
          id="app-sidebar"
          ref={sidebarRef}
          inert={menuHidden}
          role={menuOpen ? 'dialog' : undefined}
          aria-modal={menuOpen ? 'true' : undefined}
          aria-label="Main menu"
          tabIndex={-1}
          className={`fixed inset-y-0 left-0 z-30 flex w-72 max-w-[85vw] flex-col overflow-y-auto border-r border-slate-800 bg-[#0B1220] px-5 py-6 text-slate-200 outline-none nav-drawer md:sticky md:top-0 md:h-dvh md:w-60 md:max-w-none md:shrink-0 md:translate-x-0 lg:w-72 ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/25">
                <Shield className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-lg font-extrabold tracking-tight text-white">ToxiGuard AI</p>
                <p className="text-xs text-slate-400">Moderation + Cyber Alerts</p>
              </div>
            </div>
            <button
              ref={closeMenuRef}
              type="button"
              aria-label="Close menu"
              className="pressable inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/[0.07] hover:text-white md:hidden"
              onClick={onMobileClose}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-8 rounded-xl border border-white/10 bg-white/[0.04] p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Active Session</p>
            <p className="mt-3 text-sm font-semibold text-white [overflow-wrap:anywhere]">{user.name}</p>
            <p className="mt-1 text-sm text-slate-400">{user.role}</p>
          </div>

          <nav aria-label="Primary" className="mt-8 space-y-1.5">
            {visibleNavigation.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3.5 py-3 text-sm font-bold transition-colors ${
                      isActive ? 'bg-[#172033] text-white ring-1 ring-white/10' : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
                    }`
                  }
                  onClick={() => {
                    if (!mobileOpen) return
                    // The new page's heading takes focus, so the menu button should not.
                    skipMenuRestoreRef.current = true
                    onMobileClose()
                  }}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  {item.label}
                </NavLink>
              )
            })}
          </nav>

          <div className="mt-auto hidden pt-10 md:block">
            <div className="rounded-xl border border-cyan-500/15 bg-cyan-500/[0.08] p-4 text-sm text-cyan-100">
              <p className="font-semibold">{mock ? 'Mock data mode' : 'Live API'}</p>
              <p className="mt-2 break-all text-cyan-50/75">
                {mock ? 'Responses are generated locally in this browser.' : getApiBaseUrl()}
              </p>
            </div>
          </div>
        </aside>

        {mobileOpen ? (
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className="nav-scrim fixed inset-0 z-20 bg-slate-950/35 md:hidden"
            onClick={onMobileClose}
          />
        ) : null}

        <div className="min-w-0 flex-1">
          <header className="relative z-10 border-b border-slate-200 bg-white/95 backdrop-blur-xl md:sticky md:top-0">
            <div className="flex flex-wrap items-center gap-2 px-4 py-3 md:gap-3 md:px-8 md:py-4">
              <button
                type="button"
                className="pressable inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 md:hidden"
                onClick={onMobileToggle}
                aria-label="Open menu"
                aria-expanded={menuOpen}
                aria-controls="app-sidebar"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <div ref={searchRef} onBlur={closeOnBlurOutside} className="relative min-w-[220px] flex-1 max-md:order-last max-md:basis-full">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="search"
                  role="combobox"
                  aria-label="Search"
                  aria-expanded={isSearchOpen}
                  aria-controls={searchPanelId}
                  aria-haspopup="dialog"
                  aria-autocomplete="list"
                  value={searchQuery}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  onFocus={handleSearchFocus}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={searchLabel}
                  className="field-control h-11 w-full rounded-xl pl-11 pr-4 md:h-12"
                />
                <OverlayPanel
                  open={isSearchOpen}
                  id={searchPanelId}
                  label="Search results"
                  className="left-0 right-auto w-full max-w-[34rem] origin-top-left"
                >
                  <div ref={searchPanelRef} onKeyDown={handleSearchPanelKeyDown}>
                    <SearchResultsDropdown
                      groups={searchGroups}
                      onSelect={(item) => {
                        onSearchSelect(item)
                        setActiveDropdown(null)
                      }}
                    />
                  </div>
                </OverlayPanel>
              </div>
              <div className="max-md:mr-auto">
                <HealthIndicator
                  health={health.health}
                  error={health.error}
                  checking={health.checking}
                  lastCheckedAt={health.lastCheckedAt}
                  mock={mock}
                  canOpenSettings={canAccess(user.role, '/settings')}
                />
              </div>
              <div ref={bellRef} onBlur={closeOnBlurOutside} className="relative max-sm:static">
                <button
                  ref={bellButtonRef}
                  type="button"
                  onClick={() => setActiveDropdown((current) => (current === 'notifications' ? null : 'notifications'))}
                  aria-label={notificationCount > 0 ? `Notifications, ${notificationCount} unread` : 'Notifications'}
                  aria-expanded={activeDropdown === 'notifications'}
                  aria-haspopup="dialog"
                  aria-controls={bellPanelId}
                  className="pressable relative inline-flex h-11 w-11 md:h-12 md:w-12 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                >
                  <Bell className="h-5 w-5" aria-hidden="true" />
                  {notificationCount > 0 ? (
                    <span aria-hidden="true" className="absolute right-1 top-1 min-w-5 rounded-full bg-red-600 px-1.5 text-center text-[10px] font-extrabold tabular-nums text-white ring-2 ring-white">
                      {notificationCount > 99 ? '99+' : notificationCount}
                    </span>
                  ) : null}
                </button>
                <OverlayPanel
                  open={activeDropdown === 'notifications'}
                  id={bellPanelId}
                  label="Notifications"
                  className="w-[24rem] max-sm:left-4 max-sm:right-4 max-sm:w-auto"
                >
                  <NotificationDropdown
                    notifications={notifications}
                    totalCount={notificationTotal}
                    unreadCount={notificationCount}
                    canViewAlerts={canAccess(user.role, '/alerts')}
                    onMarkAllRead={onMarkNotificationsRead}
                    onViewAllAlerts={() => {
                      onViewAllAlerts()
                      setActiveDropdown(null)
                    }}
                    onSelect={(notification) => {
                      onNotificationSelect(notification)
                      setActiveDropdown(null)
                    }}
                  />
                </OverlayPanel>
              </div>
              <div ref={profileRef} onBlur={closeOnBlurOutside} className="relative">
                <button
                  ref={profileButtonRef}
                  type="button"
                  onClick={() => setActiveDropdown((current) => (current === 'profile' ? null : 'profile'))}
                  aria-expanded={activeDropdown === 'profile'}
                  aria-haspopup="dialog"
                  aria-controls={profilePanelId}
                  aria-label={`Account menu, ${user.name}, ${user.role}`}
                  className="pressable inline-flex h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 md:h-12 md:px-4 text-sm font-bold text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                >
                  {/* Very narrow phones: just the initial, so the row does not wrap. */}
                  <span aria-hidden="true" className="min-[360px]:hidden">{user.name.charAt(0)}</span>
                  <span className="text-left leading-tight max-[359px]:hidden">
                    {user.name.split(' ')[0]}
                    <span className="block text-xs font-semibold text-slate-600">{user.role}</span>
                  </span>
                  <ChevronDown aria-hidden="true" className={`h-4 w-4 text-slate-500 transition-transform duration-200 max-[359px]:hidden ${activeDropdown === 'profile' ? 'rotate-180' : ''}`} />
                </button>
                <OverlayPanel
                  open={activeDropdown === 'profile'}
                  id={profilePanelId}
                  label="Account"
                  className="w-72 max-w-[calc(100vw-2rem)]"
                >
                  <ProfileDropdown
                    user={user}
                    onProfile={
                      canAccess(user.role, '/users')
                        ? () => {
                            navigate('/users')
                            setActiveDropdown(null)
                          }
                        : undefined
                    }
                    onSettings={
                      canAccess(user.role, '/settings')
                        ? () => {
                            navigate('/settings')
                            setActiveDropdown(null)
                          }
                        : undefined
                    }
                    onSignOut={() => {
                      setActiveDropdown(null)
                      onLogout()
                    }}
                  />
                </OverlayPanel>
              </div>
            </div>
            {offline ? (
              <div role="status" className="flex flex-wrap items-center gap-3 border-t border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-800 md:px-8">
                <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1">{DEFAULT_MESSAGES.NETWORK} Pages that use sample data keep working.</span>
                <button type="button" className="secondary-button h-9" onClick={health.check} disabled={health.checking}>
                  Retry
                </button>
              </div>
            ) : null}
          </header>

          <main id="main-content" ref={mainRef} tabIndex={-1} className="px-4 py-6 outline-none md:px-8 md:py-8">
            <ErrorBoundary>
              <Outlet />
            </ErrorBoundary>
          </main>
        </div>
      </div>
    </div>
  )
}
