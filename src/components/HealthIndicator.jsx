import { Link } from 'react-router-dom'

const TIME = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })

export function HealthIndicator({ health, error, checking, lastCheckedAt, mock, canOpenSettings }) {
  const offline = Boolean(error) || (health !== null && !health.online)
  const online = !offline && health?.online === true

  let dot = 'bg-slate-400'
  let text = checking ? 'Checking...' : 'API status'
  let tone = 'border-slate-300 bg-slate-50 text-slate-700'
  let modelName = null

  if (offline) {
    dot = 'bg-red-500'
    text = 'API offline'
    tone = 'border-red-200 bg-red-50 text-red-700'
  } else if (mock) {
    text = 'Mock mode'
  } else if (online) {
    dot = 'bg-emerald-500'
    text = 'API online'
    tone = 'border-emerald-200 bg-emerald-50 text-emerald-800'
    modelName = health.modelName
  }

  const checked = lastCheckedAt ? `Last checked ${TIME.format(lastCheckedAt)}` : 'Not checked yet'
  const classes = `inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-xl border px-3 md:h-12 md:px-3.5 text-sm font-bold ${tone}`
  const content = (
    <>
      <span className={`h-2.5 w-2.5 rounded-full ${dot}`} aria-hidden="true" />
      <span>{text}</span>
      {modelName ? <span className="hidden font-medium text-emerald-700 md:inline">· {modelName}</span> : null}
    </>
  )

  if (canOpenSettings) {
    return (
      <Link to="/settings#connection" data-online={online && !mock || undefined} title={`${checked}. Open connection settings.`} className={`${classes} transition-[color,background-color,border-color,filter] hover:brightness-95`}>
        {content}
      </Link>
    )
  }

  return (
    <div data-online={online && !mock || undefined} title={checked} className={classes}>
      {content}
    </div>
  )
}
