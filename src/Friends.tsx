import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { FindById } from './FindById'
import { invitation, pretty } from './ids'
import { SITE } from './project'
import { useOnce, usePeople, type Person } from './people'
import { Undo, type Answered } from './Postcard'
import { Avatar, Icon, Poster } from './ui'

/** Someone who wants to be your friend. It waits here until you answer. */
function Request({ p, onDone }: { p: Person; onDone: (x: Answered) => void }) {
  const { accept, endFriend } = usePeople()
  const { run, busy, problem } = useOnce()
  return (
    <div className="row-item request">
      <Avatar id={p.id} />
      <div>
        <span><b className="two-lines">{p.name}</b><small>Wants to be your friend</small></span>
        <div className="actions">
          <button className="btn main" disabled={busy} aria-label={`Accept ${p.name}`} onClick={async () => { if (await run(() => accept(p))) onDone({ said: `You and ${p.name} are friends now.` }) }}>Accept</button>
          <button className="btn" disabled={busy} aria-label={`Decline ${p.name}`} onClick={async () => { if (await run(() => endFriend(p))) onDone({ said: `You declined ${p.name}.` }) }}>Decline</button>
        </div>
        {problem && <p className="problem" role="alert">{problem}</p>}
      </div>
    </div>
  )
}

/** Your friends, each with a page of their own, and your ID to add more. */
export function Friends() {
  const { circle, failed, reload: load, endFriend } = usePeople()
  const { code = '', friends = [], requests = [], asked = [], received = [], sent = [] } = circle ?? {}
  const [said, setSaid] = useState('')
  const [copied, setCopied] = useState(false)
  const [answered, setAnswered] = useState<Answered>()

  const { run, busy } = useOnce()
  const line = useRef<HTMLParagraphElement>(null)
  /** The button they pressed is gone afterwards, so keyboards and screen readers continue at the message. */
  const end = async (who: Person, good: string) => {
    setSaid(await run(() => endFriend(who)) ? good : "That didn't go through. Try again.")
    line.current?.focus()
  }

  /** The device's own way to send something, or copied if it has none. */
  async function invite() {
    const text = invitation(code, SITE)
    if (!navigator.share) return copy(text, 'Invitation copied. Paste it in a message to your friend.')
    // Closing the share window is not a problem to report.
    await navigator.share({ text }).catch((e: Error) => { if (e.name !== 'AbortError') copy(text, 'Invitation copied. Paste it in a message to your friend.') })
  }

  async function copy(text: string, good = '') {
    try {
      await navigator.clipboard.writeText(text)
      if (good) return setAnswered({ said: good })
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setSaid('Copying is blocked here. Select the ID and copy it yourself.')
    }
  }

  return (
    <>
      <h1>Friends</h1>
      {failed && <p className="problem">Couldn't load your friends. <button className="quiet inline" onClick={load}>Try again</button></p>}
      <p ref={line} tabIndex={-1} className="said" role="status">{said}</p>
      {requests.length > 0 && <ul className="panel">{requests.map((p) => <li key={p.id}><Request p={p} onDone={setAnswered} /></li>)}</ul>}
      {friends.length + asked.length > 0 && (
        <ul className="panel">
          {friends.map((p) => {
            const theirs = received.find((x) => x.who.id === p.id)
            const latest = theirs ?? sent.find((x) => x.who.id === p.id)
            const waiting = received.filter((x) => x.who.id === p.id && x.answer === 'new').length
            return (
              <li key={p.id}>
                <Link className="row-item" to={`/friends/${p.id}`}>
                  <Avatar id={p.id} />
                  <span><b className="two-lines">{p.name}</b><small className={waiting ? 'gold-text' : ''}>{waiting ? `${waiting} waiting for you` : latest ? `${theirs ? 'They' : 'You'} suggested ${latest.title.title}` : 'No suggestions yet'}</small></span>
                  {latest && <Poster t={latest.title} bare />}
                  <span className="go"><Icon name="back" /></span>
                </Link>
              </li>
            )
          })}
          {asked.map((p) => (
            <li key={p.id} className="row-item">
              <Avatar id={p.id} />
              <span><b className="two-lines">{p.name}</b><small>Hasn't answered your request yet</small></span>
              <button className="light" disabled={busy} aria-label={`Take back your request to ${p.name}`} onClick={() => end(p, `You took back your request to ${p.name}.`)}>Take back</button>
            </li>
          ))}
        </ul>
      )}
      <h2>Add a friend</h2>
      {circle && !friends.length && !requests.length && !asked.length && <p className="empty">No friends yet. Invite someone, or type their ID.</p>}
      {code && (
        <div className="labelled">
          <span className="label">Your own ID</span>
          <div className="friend-id"><strong>{pretty(code)}</strong><button className="btn" onClick={() => copy(pretty(code))}>{copied ? 'Copied' : 'Copy'}</button></div>
          <button className="btn invite" onClick={invite}><Icon name="send" />Invite a friend</button>
        </div>
      )}
      <FindById onChange={load} />
      <Undo answered={answered} onDone={setAnswered} />
    </>
  )
}
