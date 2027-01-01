import { useEffect, useState } from 'react'
import { Eye, EyeOff, LoaderCircle, ShieldAlert } from 'lucide-react'
import { friendlyMessage } from '../services/errors'
import { isMockMode } from '../services/mode'

const DEMO_ACCOUNTS = [
  { email: 'admin@toxiguard.demo', role: 'Admin' },
  { email: 'moderator@toxiguard.demo', role: 'Moderator' },
  { email: 'user@toxiguard.demo', role: 'User' },
]

export function LoginPage({ onLogin, onSignup }) {
  // Demo accounts exist only in mock mode; a real server needs a real account.
  const demo = isMockMode()
  const [isSignup, setIsSignup] = useState(false)
  const [name, setName] = useState('')
  const [confirm, setConfirm] = useState('')
  const [email, setEmail] = useState(demo ? 'admin@toxiguard.demo' : '')
  const [password, setPassword] = useState(demo ? 'password' : '')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setMounted(true))
    return () => window.cancelAnimationFrame(frame)
  }, [])

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting) return
    if (!email.trim() || !password.trim()) {
      setError('Enter your email and password to sign in.')
      return
    }
    if (isSignup) {
      const problem =
        name.trim().length < 2
          ? 'Enter your name.'
          : password.length < 8
            ? 'Password must be at least 8 characters.'
            : password !== confirm
              ? 'The passwords do not match.'
              : ''
      if (problem) {
        setError(problem)
        return
      }
    }
    setError('')
    setIsSubmitting(true)
    try {
      if (isSignup) await onSignup(name.trim(), email.trim(), password)
      else await onLogin(email.trim(), password)
    } catch (err) {
      setError(friendlyMessage(err))
      setIsSubmitting(false)
    }
  }

  const switchMode = () => {
    setIsSignup((current) => !current)
    setPassword('')
    setConfirm('')
    setError('')
  }

  const fillAccount = (account) => {
    setEmail(account.email)
    setPassword('password')
    setError('')
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[radial-gradient(circle_at_top_left,_rgba(8,145,178,0.22),_transparent_34%),radial-gradient(circle_at_bottom_right,_rgba(29,78,216,0.14),_transparent_34%),linear-gradient(180deg,#020817_0%,#0B1220_100%)] px-4 py-6 sm:py-10">
      <div
        className={`grid w-full max-w-6xl grid-cols-1 overflow-hidden rounded-2xl border border-white/10 bg-white shadow-[0_45px_120px_-58px_rgba(8,145,178,0.55)] login-card lg:grid-cols-[1.05fr_0.95fr] ${
          mounted ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
        }`}
      >
        <section className="hidden bg-[linear-gradient(180deg,rgba(8,47,73,0.98),rgba(15,23,42,0.98))] p-10 text-white lg:flex lg:flex-col">
          <div className="flex items-center gap-3">
            <div className="shield-pulse flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-400/16 ring-1 ring-cyan-300/20">
              <ShieldAlert className="h-6 w-6 text-cyan-300" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">ToxiGuard AI</h1>
              <p className="text-sm text-cyan-100/70">Toxic comment detection & cyber alert monitoring</p>
            </div>
          </div>

          <div className="mt-12 space-y-5">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-cyan-200">Security Operations Dashboard</p>
            <h2 className="max-w-md text-5xl font-extrabold tracking-tight">
              Review risky conversations before they become incidents.
            </h2>
            <p className="max-w-lg text-base leading-7 text-slate-300">
              Analyze comments and documents, escalate high-risk alerts, and generate moderation reports from one dashboard.
            </p>
          </div>

          <div className="mt-auto grid gap-4 pt-16">
            <div className="rounded-xl border border-white/10 bg-white/[0.06] p-5">
              <p className="text-sm font-semibold text-white">Role-based access</p>
              <p className="mt-3 text-sm text-slate-300">
                Admins manage users and models, moderators review the queue and alerts, and users analyze their own comments.
              </p>
            </div>
          </div>
        </section>

        <section className="min-w-0 p-6 sm:p-10">
          <div className="mx-auto max-w-md">
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-50 ring-1 ring-cyan-200">
                <ShieldAlert className="h-5 w-5 text-cyan-700" aria-hidden="true" />
              </div>
              <h1 className="text-xl font-extrabold tracking-tight text-slate-950">ToxiGuard AI</h1>
            </div>
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-cyan-700">{isSignup ? 'Sign up' : 'Sign in'}</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">{isSignup ? 'Create your account' : 'Access the dashboard'}</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              {isSignup ? 'New accounts start with the User role.' : 'Sign in with your ToxiGuard account to continue.'}
            </p>

            <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
              {isSignup ? (
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-slate-700">Full name</span>
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    maxLength={80}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="field-control h-12 w-full px-4"
                  />
                </label>
              ) : null}
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">Email</span>
                <input
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="field-control h-12 w-full px-4"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">Password</span>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={isSignup ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="field-control h-12 w-full pl-4 pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="pressable absolute right-0.5 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </div>
              </label>
              {isSignup ? (
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-slate-700">Confirm password</span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)}
                    className="field-control h-12 w-full px-4"
                  />
                </label>
              ) : null}
              {error ? (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                  {error}
                </p>
              ) : null}
              <button type="submit" className="primary-button h-12 w-full justify-center" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                    {isSignup ? 'Creating account...' : 'Signing in...'}
                  </>
                ) : (
                  isSignup ? 'Create account' : 'Sign in to Dashboard'
                )}
              </button>
            </form>

            <p className="mt-5 text-center text-sm text-slate-600">
              {isSignup ? 'Already have an account?' : 'New to ToxiGuard?'}{' '}
              <button type="button" onClick={switchMode} disabled={isSubmitting} className="min-h-11 font-bold text-cyan-700 hover:underline">
                {isSignup ? 'Sign in' : 'Create an account'}
              </button>
            </p>

            {demo && !isSignup ? (
            <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-5">
              <p className="text-sm font-semibold text-slate-900">Demo accounts</p>
              <p className="mt-1 text-xs text-slate-600">Select an account to fill the form. The password is "password".</p>
              <div className="mt-3 space-y-2">
                {DEMO_ACCOUNTS.map((account) => (
                  <button
                    key={account.email}
                    type="button"
                    onClick={() => fillAccount(account)}
                    className="pressable flex min-h-11 w-full flex-wrap items-center justify-between gap-x-3 gap-y-0.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-left text-sm hover:border-cyan-400 hover:bg-cyan-50/50"
                  >
                    <span className="min-w-0 font-medium text-slate-700 [overflow-wrap:anywhere]">{account.email}</span>
                    <span className="text-xs font-bold text-slate-600">{account.role}</span>
                  </button>
                ))}
              </div>
            </div>
            ) : null}
          </div>
        </section>
      </div>
    </main>
  )
}
