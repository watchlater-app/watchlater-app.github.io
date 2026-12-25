import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { alertsAreOn, canAlert, turnOffAlerts, turnOnAlerts } from './alerts'
import { seatColors } from './auth'
import { Face } from './Face'
import { FindById } from './FindById'
import { usePeople, type Person } from './people'
import { Sent } from './Postcard'
import { supabase } from './supabase'

const pretty = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`

/** Your ID, the people who asked to add you, your friends, and what you suggested to them. */
export function Friends({ id }: { id: string }) {
  const { circle, failed, reload: load } = usePeople()
  const { code = '', friends = [], requests = [] } = circle ?? {}
  const [said, setSaid] = useState('')
  const [removing, setRemoving] = useState('')
  const [copied, setCopied] = useState(false)

  async function accept(who: Person) {
    const { error } = await supabase.from('friendships').update({ accepted: true }).eq('from_id', who.id).eq('to_id', id)
    setSaid(error ? "That didn't go through. Try again." : `You and ${who.name} are friends now.`)
    load()
  }

  async function end(who: Person) {
    const { error } = await supabase.from('friendships').delete().or(`and(from_id.eq.${who.id},to_id.eq.${id}),and(from_id.eq.${id},to_id.eq.${who.id})`)
    if (error) setSaid("That didn't go through. Try again.")
    setRemoving('')
    load()
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(pretty(code))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setSaid('Copying is blocked here. Select the ID and copy it yourself.')
    }
  }

  const face = (p: Person, more = '') => <span className="who"><span className="avatar" aria-hidden="true"><Face face={p.face} color={seatColors[p.color]} /></span><span>{p.name}{more}</span></span>

  return (
    <>
      <h1>Friends</h1>
      {failed && <p className="problem">Couldn't load your friends. <button className="quiet inline" onClick={load}>Try again</button></p>}
      <p className="said" role="status">{said}</p>
      {requests.map((p) => (
        <div key={p.id} className="line asking">
          {face(p, ' wants to be your friend')}
          <span className="pair"><button className="btn main" aria-label={`Accept ${p.name}`} onClick={() => accept(p)}>Accept</button><button className="btn" aria-label={`Decline ${p.name}`} onClick={() => end(p)}>Decline</button></span>
        </div>
      ))}
      {friends.map((p) => (
        <div key={p.id} className="line">
          {face(p)}
          {removing === p.id
            ? <span className="pair"><button className="btn danger" onClick={() => end(p)}>Remove {p.name}</button><button className="btn" onClick={() => setRemoving('')}>Keep</button></span>
            : <span className="pair">{p.stats_open && <Link className="btn" to={`/stats/${p.id}`} aria-label={`${p.name}'s stats`}>Stats</Link>}<button className="btn" aria-label={`Remove ${p.name}`} onClick={() => setRemoving(p.id)}>Remove</button></span>}
        </div>
      ))}
      <Sent />
      <h2>Add a friend</h2>
      {circle && !friends.length && !requests.length && <p className="empty">No friends yet. Send your ID to someone, or type theirs.</p>}
      {code && (
        <div className="friend-id">
          <span><small>Your friend ID</small><strong>{pretty(code)}</strong></span>
          <button className="btn" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
        </div>
      )}
      <FindById onChange={load} />
      <Alerts />
    </>
  )
}

/** A message on this device when a friend suggests something. Off until someone wants it. */
function Alerts() {
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  useEffect(() => { alertsAreOn().then(setOn, () => {}) }, [])
  async function turn(want: boolean) {
    setBusy(true)
    setProblem(want ? await turnOnAlerts() ?? '' : '')
    if (!want) await turnOffAlerts().catch(() => {})
    setOn(await alertsAreOn().catch(() => false))
    setBusy(false)
  }
  return (
    <>
      <h2>Alerts</h2>
      {canAlert
        ? <label className="line switch"><span>Tell me when a friend suggests something<small>On this device, even when WatchLater is closed</small></span><input type="checkbox" role="switch" checked={on} disabled={busy} onChange={(e) => turn(e.target.checked)} /></label>
        : <p className="empty">This browser can't show alerts. On an iPhone or iPad, add WatchLater to your Home Screen and open it from there. <Link to="/me">See how on You</Link></p>}
      {problem && <p className="problem" role="alert">{problem}</p>}
    </>
  )
}
