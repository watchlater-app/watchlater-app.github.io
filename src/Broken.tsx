import { Component, type ReactNode } from 'react'
import { forgetLast } from './last'

/** Without this, one mistake on one page would leave the whole screen empty. */
export class Broken extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  // An odd copy on this device could be the reason, and it loads again anyway.
  componentDidCatch() { forgetLast() }
  render() {
    if (!this.state.broken) return this.props.children
    return (
      <main className="broken" role="alert">
        <h1>Something went wrong</h1>
        <p>Your list and friends are safe.</p>
        <button className="btn main" onClick={() => { window.location.hash = '#/'; window.location.reload() }}>Open WatchLater again</button>
      </main>
    )
  }
}
