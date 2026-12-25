import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { alertsAreOn, canAlert, turnOffAlerts, turnOnAlerts } from './alerts'
import { usePeople } from './people'

/** Undefined until we know. */
function useAlerts() {
  const [on, setOn] = useState<boolean>()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const look = () => alertsAreOn().then(setOn, () => setOn(false))
  useEffect(() => { look() }, [])
  async function turn(want: boolean) {
    if (busy) return
    setBusy(true)
    setProblem(want ? await turnOnAlerts() ?? '' : '')
    if (!want) await turnOffAlerts().catch(() => {})
    await look()
    setBusy(false)
  }
  return { on, busy, problem, turn }
}

const how = <Link to="/me" state={{ install: true }}>See how</Link>

/** A message on this device when a friend suggests something. Off until someone wants it. */
export function Alerts() {
  const { on, busy, problem, turn } = useAlerts()
  return (
    <>
      <h2>Alerts</h2>
      {canAlert
        ? <label className="line switch"><span>Tell me about suggestions and friend requests<small>On this device, even when WatchLater is closed</small></span><input type="checkbox" role="switch" checked={!!on} disabled={busy} onChange={(e) => turn(e.target.checked)} /></label>
        : <p className="empty">This browser can't show alerts. On an iPhone or iPad, add WatchLater to your Home Screen and open it from there. {how}</p>}
      {problem && <p className="problem" role="alert">{problem}</p>}
    </>
  )
}

const NO = 'watchlater-no-alerts'

/** Asks once on Home, when there is a friend who could suggest something. "Not now" is remembered. */
export function AlertOffer() {
  const { circle } = usePeople()
  const { on, busy, problem, turn } = useAlerts()
  const [no, setNo] = useState(() => localStorage.getItem(NO) === '1')
  const [done, setDone] = useState(false)
  if (done && on) return <p className="said home-said" role="status">Alerts are on for this device.</p>
  if (no || on !== false || !circle?.friends.length || (canAlert && Notification.permission === 'denied' && !problem)) return null
  return (
    <section className="offer glass">
      <div>
        <h2>Know when a friend suggests something?</h2>
        <p>{canAlert ? 'Get an alert on this device, even when WatchLater is closed.' : <>On an iPhone or iPad, first put WatchLater on your Home Screen. {how}</>}</p>
        {problem && <p className="problem" role="alert">{problem}</p>}
      </div>
      <div className="actions">
        {canAlert && <button className="btn main" disabled={busy} onClick={() => { setDone(true); turn(true) }}>Turn on alerts</button>}
        <button className="btn" onClick={() => { localStorage.setItem(NO, '1'); setNo(true) }}>Not now</button>
      </div>
    </section>
  )
}
