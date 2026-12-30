import { useEffect, useId, useState } from 'react'
import { Bell, ChevronRight, Cpu, LoaderCircle, Moon, Plug, ShieldCheck, SlidersHorizontal, Sun } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { FieldError } from '../components/feedback'
import { PageHeader } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { getApiBaseUrl, getModels, getPredictionHistory, getServerHealth, isMockMode, isMockOffline, setMockOffline } from '../services/api'
import { formatDateTime } from '../utils/format'
import {
  HIGH_THRESHOLD_RANGE,
  MEDIUM_THRESHOLD_RANGE,
  highFloor,
  mediumCeiling,
  validateSettings,
} from '../utils/validation'

function ConnectionCard({ health, onNotify }) {
  const mock = isMockMode()
  const [simulateOffline, setSimulateOffline] = useState(() => isMockOffline())
  const offline = Boolean(health.error) || (health.health !== null && !health.health.online)
  const online = !offline && health.health?.online === true

  let status = 'Checking...'
  let dot = 'bg-slate-400'
  if (offline) {
    status = 'Offline'
    dot = 'bg-red-500'
  } else if (online) {
    status = health.health.modelName ? `Online · ${health.health.modelName}` : 'Online'
    dot = 'bg-emerald-500'
  }

  const handleTest = async () => {
    const result = await health.check()
    if (result.ok) onNotify('Connection OK', 'The ToxiGuard API responded.', 'success')
    else onNotify('Connection failed', "Can't reach the ToxiGuard API.", 'warning')
  }

  // Vital means the server's health API says "healthy", the model is loaded and the database can be read.
  const [vitality, setVitality] = useState(null)
  const handleVitality = async () => {
    setVitality({ checking: true })
    const result = await health.check()
    let server = null
    try {
      server = await getServerHealth()
    } catch {
      // Reported below.
    }
    let problem = null
    if (!result.ok || !server) problem = 'The server is not responding.'
    else if (server.status !== 'healthy') problem = `The health API reports "${server.status}".`
    else if (result.health.modelLoaded === false) problem = 'The model is not loaded.'
    else {
      try {
        await getPredictionHistory({ page: 1, pageSize: 1 })
      } catch {
        problem = 'The database could not be read.'
      }
    }
    setVitality({ checking: false, problem })
  }

  const handleToggle = (event) => {
    const next = event.target.checked
    setMockOffline(next)
    setSimulateOffline(next)
    health.check()
  }

  return (
    <section id="connection" className="premium-panel min-w-0 scroll-mt-28 p-6">
      <h2 className="text-lg font-bold text-slate-950">Connection</h2>
      <p className="mt-1 text-sm text-slate-500">
        {mock
          ? 'The app is running on built-in sample data, so no server is needed.'
          : 'Check that the ToxiGuard server is reachable.'}
      </p>
      <dl className="mt-4 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-semibold text-slate-500">Mode</dt>
          <dd className="mt-1 font-bold text-slate-900">{mock ? 'Sample data' : 'Live'}</dd>
        </div>
        {mock ? null : (
          <div className="min-w-0">
            <dt className="font-semibold text-slate-500">Server address</dt>
            <dd className="mt-1 break-all font-mono text-slate-900">{getApiBaseUrl()}</dd>
          </div>
        )}
        <div>
          <dt className="font-semibold text-slate-500">Status</dt>
          <dd className="mt-1 flex items-center gap-2 font-bold text-slate-900">
            <span className={`h-2.5 w-2.5 rounded-full ${dot}`} aria-hidden="true" />
            {status}
          </dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-500">Last checked</dt>
          <dd className="mt-1 font-medium text-slate-900">{health.lastCheckedAt ? formatDateTime(health.lastCheckedAt) : 'Not checked yet'}</dd>
        </div>
      </dl>

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button type="button" className="secondary-button" onClick={handleTest} disabled={health.checking}>
          {health.checking ? (
            <>
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
              Testing...
            </>
          ) : (
            'Test connection'
          )}
        </button>
        <button type="button" className="secondary-button" onClick={handleVitality} disabled={vitality?.checking}>
          {vitality?.checking ? (
            <>
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
              Checking vitality...
            </>
          ) : (
            'Test server vitality'
          )}
        </button>
        {mock ? (
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              role="switch"
              checked={simulateOffline}
              onChange={handleToggle}
              aria-describedby="offline-help"
              className="h-5 w-5 accent-blue-700"
            />
            <span>
              Simulate server offline
              <span id="offline-help" className="block text-xs font-medium text-slate-500">
                Test how the pages look when the server can&apos;t be reached. Stays on until you turn it off.
              </span>
            </span>
          </label>
        ) : null}
      </div>

      <div role="status">
        {vitality && !vitality.checking ? (
          <p
            className={`mt-4 rounded-lg border px-4 py-3 text-sm font-bold ${
              vitality.problem ? 'border-red-300 bg-red-50 text-red-800' : 'border-emerald-300 bg-emerald-50 text-emerald-800'
            }`}
          >
            {vitality.problem ? `Server's vitality is broken. ${vitality.problem}` : 'Your server is vital.'}
          </p>
        ) : null}
      </div>
    </section>
  )
}

function ThemeSwitch({ theme, onThemeChange }) {
  const dark = theme === 'dark'
  const Icon = dark ? Moon : Sun

  return (
      <label className="flex cursor-pointer items-center justify-between gap-4">
        <span className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700" aria-hidden="true">
            <Icon className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-sm font-bold text-slate-900">Dark mode</span>
            <span id="dark-mode-help" className="block text-xs font-medium text-slate-500">
              Applies straight away and is remembered in this browser.
            </span>
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-label="Dark mode"
          aria-describedby="dark-mode-help"
          checked={dark}
          onChange={(event) => onThemeChange(event.target.checked ? 'dark' : 'light')}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="relative h-7 w-12 shrink-0 rounded-full bg-slate-300 transition-colors after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-blue-600 peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue-600"
        />
      </label>
  )
}

function Disclosure({ title, hint, children }) {
  return (
    <details className="group rounded-xl border border-slate-200">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-3 [&::-webkit-details-marker]:hidden">
        <ChevronRight className="h-4 w-4 shrink-0 text-slate-500 transition-transform [details[open]>summary>&]:rotate-90" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block text-sm font-bold text-slate-900">{title}</span>
          <span className="block text-xs font-medium text-slate-500">{hint}</span>
        </span>
      </summary>
      <div className="space-y-3 border-t border-slate-200 p-4">{children}</div>
    </details>
  )
}

const TABS = [
  { id: 'detection', label: 'Detection', hint: 'Severity thresholds', icon: ShieldCheck },
  { id: 'model', label: 'Model', hint: 'Default model', icon: Cpu },
  { id: 'notifications', label: 'Notifications', hint: 'Bell menu', icon: Bell },
  { id: 'connection', label: 'Connection', hint: 'Server status', icon: Plug },
  { id: 'advanced', label: 'Advanced', hint: 'Extra options', icon: SlidersHorizontal, adminOnly: true },
]

function SettingsTabs({ tabs, active, onSelect }) {
  const move = (event) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const index = tabs.findIndex((tab) => tab.id === active)
    const next = tabs[(index + step + tabs.length) % tabs.length]
    onSelect(next.id)
    document.getElementById(`settings-tab-${next.id}`)?.focus()
  }

  return (
    <div role="tablist" aria-label="Settings sections" onKeyDown={move} className="premium-panel grid grid-cols-2 gap-1 p-2 lg:grid-cols-1 lg:self-start">
      {tabs.map(({ id, label, hint, icon: Icon }) => {
        const selected = id === active
        return (
          <button
            key={id}
            id={`settings-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls="settings-panel"
            tabIndex={selected ? 0 : -1}
            onClick={() => onSelect(id)}
            className={`pressable flex min-h-12 items-center gap-3 rounded-lg px-3 py-2.5 text-left ${selected ? 'bg-blue-50 text-blue-800' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-sm font-bold">{label}</span>
              <span className="hidden text-xs font-medium text-slate-500 lg:block">{hint}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

function Helper({ id, children }) {
  return (
    <p id={id} className="mt-1 text-xs font-medium leading-5 text-slate-500">
      {children}
    </p>
  )
}

function ToggleRow({ id, label, helper, checked, onChange, disabled = false }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
      <label htmlFor={id} className="flex min-h-8 cursor-pointer items-center justify-between gap-4">
        <span className="min-w-0 text-sm font-semibold text-slate-700">{label}</span>
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-describedby={`${id}-help`}
          onChange={(event) => onChange(event.target.checked)}
          className="h-5 w-5 shrink-0 accent-blue-700 disabled:cursor-not-allowed"
        />
      </label>
      <Helper id={`${id}-help`}>{helper}</Helper>
    </div>
  )
}

function SliderRow({ id, label, helper, value, min, max, onChange, note }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold text-slate-700">{label}</label>
        <span className="text-sm font-bold tabular-nums text-slate-900">{value}%</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        value={value}
        aria-describedby={`${id}-help`}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-11 w-full accent-blue-700 sm:h-6"
      />
      <Helper id={`${id}-help`}>
        {helper}
        {note ? <span className="block text-amber-700">{note}</span> : null}
      </Helper>
    </div>
  )
}

export function SettingsPage({ settings, onChange, onSave, health, onNotify, role, theme, onThemeChange }) {
  const { hash, key: visit } = useLocation()
  // A link to #connection opens that tab; a tab picked on this visit wins over the link.
  const [picked, setPicked] = useState(null)
  const linked = hash === '#connection' ? 'connection' : null
  const tabs = TABS.filter((item) => !item.adminOnly || role === 'Admin')
  const tab = picked?.visit === visit ? picked.tab : (linked ?? picked?.tab ?? 'detection')
  const saveable = tab === 'detection' || tab === 'model' || tab === 'notifications'
  const models = useAsync(() => getModels(), [health.error === null])
  const modelOptions = models.data ?? [{ id: settings.modelPreference, name: settings.modelPreference }]
  const errorId = useId()

  const high = settings.highSeverityThreshold
  const medium = settings.mediumSeverityThreshold
  const errors = validateSettings(settings)
  const invalid = Object.keys(errors).length > 0

  // The sliders hold each other apart, so they can never reach an invalid pair.
  const setHigh = (value) => onChange('highSeverityThreshold', Math.max(value, highFloor(medium)))
  const setMedium = (value) => onChange('mediumSeverityThreshold', Math.min(value, mediumCeiling(high)))

  useEffect(() => {
    if (hash !== '#connection') return
    document.getElementById('connection')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [hash])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Choose when alerts are raised, how you are notified, and which model Analyze starts with."
      />

      <div className="grid gap-6 lg:grid-cols-[14rem_1fr]">
        <SettingsTabs tabs={tabs} active={tab} onSelect={(id) => setPicked({ tab: id, visit })} />

        <div id="settings-panel" role="tabpanel" aria-labelledby={`settings-tab-${tab}`} className="min-w-0 space-y-6">
          {tab === 'detection' ? (
            <>
              <section className="premium-panel min-w-0 p-6" aria-labelledby="settings-heading">
                <h2 id="settings-heading" className="mb-5 text-lg font-bold text-slate-950">Detection</h2>
                <div className="grid gap-6">
            <SliderRow
              id="setting-high"
              label="High severity threshold"
              helper="Comments scoring at or above this create an alert."
              value={high}
              min={HIGH_THRESHOLD_RANGE.min}
              max={HIGH_THRESHOLD_RANGE.max}
              onChange={setHigh}
              note={high <= highFloor(medium) && high < HIGH_THRESHOLD_RANGE.max ? 'High stays at least 1 point above Medium. Lower Medium to go further.' : null}
            />

            <SliderRow
              id="setting-medium"
              label="Medium severity threshold"
              helper="Toxic comments at or above this wait in Pending Review. Lower scores are marked Reviewed."
              value={medium}
              min={MEDIUM_THRESHOLD_RANGE.min}
              max={MEDIUM_THRESHOLD_RANGE.max}
              onChange={setMedium}
              note={medium >= mediumCeiling(high) ? 'Medium stays below High. Raise High to go further.' : null}
            />

            <FieldError id={`${errorId}-thresholds`} message={errors.thresholds} />


                </div>
              </section>

        <section className="premium-panel min-w-0 p-6" aria-labelledby="settings-effect-heading">
          <h2 id="settings-effect-heading" className="text-lg font-bold text-slate-950">What these settings do</h2>
          <p className="mt-2 text-sm text-slate-500">A plain summary of how your choices apply to new comments.</p>
          <ul className="mt-5 space-y-4 text-sm leading-6 text-slate-700">
            <li className="flex gap-3">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" aria-hidden="true"></span>
              <span>
                Score of <strong className="tabular-nums text-slate-950">{high}%</strong> or more: High severity. An alert is created.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden="true"></span>
              <span>
                Toxic and <strong className="tabular-nums text-slate-950">{medium}%</strong> or more: waits in Pending Review.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden="true"></span>
              <span>
                Toxic but below <strong className="tabular-nums text-slate-950">{medium}%</strong>, or not toxic: marked Reviewed.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden="true"></span>
              <span>
                Bell notifications are <strong className="text-slate-950">{settings.inAppNotifications ? 'on' : 'off'}</strong>.
              </span>
            </li>
          </ul>
        </section>
            </>
          ) : null}

          {tab === 'model' ? (
            <section className="premium-panel min-w-0 p-6" aria-labelledby="model-heading">
              <h2 id="model-heading" className="mb-5 text-lg font-bold text-slate-950">Model preference</h2>
            <div>
              <label htmlFor="setting-model" className="mb-2 block text-sm font-semibold text-slate-700">Default model</label>
              <select
                id="setting-model"
                value={settings.modelPreference}
                aria-describedby="setting-model-help"
                onChange={(event) => onChange('modelPreference', event.target.value)}
                className="field-control h-12 w-full px-4"
              >
                {modelOptions.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.name}
                  </option>
                ))}
              </select>
              <Helper id="setting-model-help">The model Analyze Comment starts with. You can still switch models there.</Helper>
            </div>
            </section>
          ) : null}

          {tab === 'notifications' ? (
            <section className="premium-panel min-w-0 p-6" aria-labelledby="notifications-heading">
              <h2 id="notifications-heading" className="mb-5 text-lg font-bold text-slate-950">Notifications</h2>
              <div className="grid gap-4">
            <ToggleRow
              id="setting-inapp"
              label="In-app notifications"
              helper="Show new comments, alerts and reports in the bell menu."
              checked={settings.inAppNotifications}
              onChange={(value) => onChange('inAppNotifications', value)}
            />

              </div>
            </section>
          ) : null}

          {tab === 'connection' ? <ConnectionCard health={health} onNotify={onNotify} /> : null}

          {tab === 'advanced' ? (
            <section className="premium-panel min-w-0 p-6" aria-labelledby="advanced-heading">
              <h2 id="advanced-heading" className="text-lg font-bold text-slate-950">Advanced</h2>
              <p className="mt-1 text-sm text-slate-500">Options most people never need to change.</p>
              <div className="mt-5 grid gap-3">
                <Disclosure title="Workspace details" hint="Signed-in role and where settings are kept">
                  <p className="text-sm text-slate-700">
                    You are signed in as <strong className="text-slate-950">{role}</strong>. These settings are saved in this browser.
                  </p>
                </Disclosure>
                <Disclosure title="Interface options" hint="How the app is displayed">
                  <Disclosure title="Display and colour" hint="Screen appearance">
                    <ThemeSwitch theme={theme} onThemeChange={onThemeChange} />
                  </Disclosure>
                </Disclosure>
              </div>
            </section>
          ) : null}

          {saveable ? (
            <div>
              <button type="button" className="primary-button min-h-11 w-full justify-center sm:w-auto" onClick={onSave} disabled={invalid}>
                Save settings
              </button>
              {invalid ? <p className="mt-2 text-xs font-semibold text-slate-600">Fix the message on the Detection tab to save.</p> : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
