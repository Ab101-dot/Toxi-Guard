import { Component } from 'react'
import { useLocation } from 'react-router-dom'
import { ErrorState } from './feedback'

class Boundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error, info) {
    console.error('Page crashed', error, info?.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <div className="mx-auto max-w-xl py-10">
        <ErrorState
          title="This page ran into a problem"
          message="Something unexpected happened while showing this page. Reloading usually fixes it."
        />
        <div className="mt-4 text-center">
          <button type="button" className="primary-button" onClick={() => window.location.reload()}>
            Reload page
          </button>
        </div>
      </div>
    )
  }
}

// Keyed by pathname so navigating to another page clears a previous crash.
export function ErrorBoundary({ children }) {
  const { pathname } = useLocation()
  return <Boundary key={pathname}>{children}</Boundary>
}
