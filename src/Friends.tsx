import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { seatColors, type SeatColor } from './auth'
import { supabase } from './supabase'

interface Person { id: string; name: string; color: SeatColor }

const answers: Record<string, string> = {
  asked: 'Request sent. You will see each other once they accept.',
  friends: 'You are friends now.',
  self: 'That is your own ID.',
  unknown: 'Nobody has that ID. Check it and try again.',
}

const pretty = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`

/** Your ID, the people who asked to add you, and your friends. The database only ever returns those people. */
export function Friends({ id }: { id: string }) {
  const [code, setCode] = useState('')
  const [friends, setFriends] = useState<Person[]>([])
  const [requests, setRequests] = useState<Person[]>([])
  const [failed, setFailed] = useState(false)
  const [typed, setTyped] = useState('')
  const [said, setSaid] = useState('')
  const [removing, setRemoving] = useState('')
  const [copied, setCopied] = useState(false)

  const load = useCallback(async () => {
    const [people, links] = await Promise.all([
      supabase.from('profiles').select('id, name, color, code').order('name'),
      supabase.from('friendships').select('from_id, to_id, accepted'),
    ])
    setFailed(!!(people.error || links.error))
    if (people.error || links.error) return
    const accepted = new Set(links.data.filter((l) => l.accepted).map((l) => (l.from_id === id ? l.to_id : l.from_id)))
    const asking = new Set(links.data.filter((l) => !l.accepted && l.to_id === id).map((l) => l.from_id))
    setCode(people.data.find((p) => p.id === id)?.code ?? '')
    setFriends(people.data.filter((p) => accepted.has(p.id)))
    setRequests(people.data.filter((p) => asking.has(p.id)))
  }, [id])

  useEffect(() => {
    load()
    // Someone may have answered while the app was in the background.
    const back = () => { if (!document.hidden) load() }
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [load])

  async function add(e: FormEvent) {
    e.preventDefault()
    const { data, error } = await supabase.rpc('add_friend', { friend_code: typed })
    setSaid(error ? "That didn't go through. Try again." : answers[data] ?? '')
    if (!error && (data === 'asked' || data === 'friends')) setTyped('')
    load()
  }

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
      setSaid('Copying is blocked here. Press and hold the ID to copy it.')
    }
  }

  const face = (p: Person) => <span className="who"><span className="avatar" aria-hidden="true" style={{ background: seatColors[p.color] }}>{p.name[0]?.toUpperCase()}</span>{p.name}</span>

  return (
    <section>
      <h2>Friends</h2>
      {failed && <p className="problem">Couldn't load your friends. <button className="quiet inline" onClick={load}>Try again</button></p>}
      {code && (
        <div className="friend-id">
          <span><small>Your friend ID</small><strong>{pretty(code)}</strong></span>
          <button className="btn" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
        </div>
      )}
      <form className="labelled" onSubmit={add}>
        <label htmlFor="friend-code">Add a friend by their ID</label>
        <div className="add-friend">
          <div className="field"><input id="friend-code" value={typed} onChange={(e) => setTyped(e.target.value)} required maxLength={12} placeholder="ABCD-2345" autoComplete="off" autoCapitalize="characters" spellCheck={false} /></div>
          <button className="btn main">Add</button>
        </div>
      </form>
      <p className="said" role="status">{said}</p>
      {requests.map((p) => (
        <div key={p.id} className="line">
          {face(p)}
          <span className="pair"><button className="btn main" aria-label={`Accept ${p.name}`} onClick={() => accept(p)}>Accept</button><button className="btn" aria-label={`Decline ${p.name}`} onClick={() => end(p)}>Decline</button></span>
        </div>
      ))}
      {friends.map((p) => (
        <div key={p.id} className="line">
          {face(p)}
          {removing === p.id
            ? <span className="pair"><button className="btn danger" onClick={() => end(p)}>Remove {p.name}</button><button className="btn" onClick={() => setRemoving('')}>Keep</button></span>
            : <button className="btn" aria-label={`Remove ${p.name}`} onClick={() => setRemoving(p.id)}>Remove</button>}
        </div>
      ))}
      {!failed && code && !friends.length && !requests.length && <p className="empty">No friends yet. Send your ID to someone, or type theirs.</p>}
    </section>
  )
}
