import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alerts } from './AlertSwitch'
import { cards, useOnce, usePeople, type Person } from './people'
import { Postcard, Undo, type Answered } from './Postcard'
import { Avatar, Back, Icon, Poster } from './ui'

/** At the top of the main pages. The number is what came in since they last looked. */
export function Bell() {
  const { unseen } = usePeople()
  const n = unseen.length
  return <Link className="bell glass" to="/notifications" aria-label={n ? `Notifications, ${n} new` : 'Notifications'}><Icon name="bell" />{n > 0 && <span className="badge" aria-hidden="true">{n > 99 ? '99+' : n}</span>}</Link>
}

function Request({ p, onDone }: { p: Person; onDone: (x: Answered) => void }) {
  const { accept, endFriend } = usePeople()
  const { run, busy, problem } = useOnce()
  return (
    <div className="row-item request">
      <Avatar id={p.id} />
      <div>
        <b className="two-lines">{p.name}</b>
        <small>Wants to be your friend</small>
        <div className="actions">
          <button className="btn main" disabled={busy} aria-label={`Accept ${p.name}`} onClick={async () => { if (await run(() => accept(p))) onDone({ said: `You and ${p.name} are friends now.` }) }}>Accept</button>
          <button className="btn" disabled={busy} aria-label={`Decline ${p.name}`} onClick={async () => { if (await run(() => endFriend(p))) onDone({ said: `You declined ${p.name}.` }) }}>Decline</button>
        </div>
        {problem && <p className="problem" role="alert">{problem}</p>}
      </div>
    </div>
  )
}

const did = { friend: '', added: 'added it to their list', seen: 'had already seen it', watched: 'watched it' }

/** Everything friends did, in one place: first what needs an answer, then what is only nice to know. */
export function Notifications() {
  const { circle, waiting, news, unseen, markSeen, failed, reload } = usePeople()
  const [answered, setAnswered] = useState<Answered>()
  // Opening the page counts as looking. The dots stay until they leave.
  const [dots, setDots] = useState<string[]>([])
  useEffect(() => { if (unseen.length) { setDots((old) => [...old, ...unseen]); markSeen() } }, [unseen, markSeen])
  const gifts = cards(waiting)
  const requests = circle?.requests ?? []
  const nothing = circle && !gifts.length && !requests.length && !news.length
  return (
    <>
      <div className="page-top"><Back to="/" /><h1>Notifications</h1></div>
      {failed && <p className="problem">Couldn't check for news. <button className="quiet inline" onClick={reload}>Try again</button></p>}
      {!circle && !failed && <p className="empty" role="status">Looking…</p>}
      {nothing && <p className="empty">Nothing yet. When a friend suggests something or answers you, it shows up here.</p>}
      {(gifts.length > 0 || requests.length > 0) && (
        <section>
          <h2>Waiting for you</h2>
          <div className="post small">
            {requests.map((p) => <Request key={p.id} p={p} onDone={setAnswered} />)}
            {gifts.map((x) => <Postcard key={x.title.id} {...x} onDone={setAnswered} />)}
          </div>
        </section>
      )}
      {news.length > 0 && (
        <section>
          <h2>News</h2>
          <ul className="panel">
            {news.map((x) => (
              <li key={x.key}>
                <Link className="row-item" to={x.title ? `/title/${x.title.id}` : `/friends/${x.who.id}`}>
                  {x.title ? <Poster t={x.title} bare /> : <Avatar id={x.who.id} />}
                  <span><b className="two-lines">{x.title?.title ?? x.who.name}</b><small>{x.title ? `${x.who.name} ${did[x.what]}` : `You and ${x.who.name} are friends now`}</small></span>
                  {dots.includes(x.key) && <i className="dot"><span className="sr">New</span></i>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Alerts />
      <Undo answered={answered} onDone={setAnswered} />
    </>
  )
}
