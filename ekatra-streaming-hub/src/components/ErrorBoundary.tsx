import { Component, type ErrorInfo, type ReactNode } from 'react'
import { resetLocalData } from '../lib/storage.ts'

interface State {
  error?: Error
}

/** Last line of defence: bad saved state must not leave a white page that comes back on every reload. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = {}

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Ekatra crashed', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <main className="empty" role="alert" style={{ maxWidth: 480, margin: '0 auto', padding: '64px 16px' }}>
        <h1 className="section-title">Something went wrong</h1>
        <p>Ekatra hit an error, possibly from data saved in this browser. Reloading may fix it; if it keeps happening, reset the local data.</p>
        <p style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <button type="button" className="pill" onClick={() => window.location.reload()}>
            Reload
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => {
              resetLocalData()
              window.location.reload()
            }}
          >
            Reset local data
          </button>
        </p>
      </main>
    )
  }
}
