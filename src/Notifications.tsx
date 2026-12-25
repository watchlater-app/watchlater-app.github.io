import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alerts } from './AlertSwitch'
import { cards, useOnce, usePeople } from './people'
import { Postcard, Undo, type Answered } from './Postcard'
import { Back, Icon, Poster } from './ui'

/** At the top of the main pages. The number is what came in since they last looked. */
export function Bell() {
  const { unseen } = usePeople()
  const n = unseen.length
  return <Link className="bell glass" to="/notifications" aria-label={n ? `Notifications, ${n} new` : 'Notifications'}><Icon name="bell" />{n > 0 && <span className="badge" aria-hidden="true">{n > 99 ? '99+' : n}</span>}</Link>
}

const did = { added: 'added it to their list', seen: 'has seen it', watched: 'watched it' }

/** Everything friends did, in one place: first what needs an answer, then what is only nice to know. */
export function Notifications() {
  const { circle, waiting, news, unseen, markSeen, clearNews, failed, reload } = usePeople()
  const { run, busy, problem } = useOnce()
  const [answered, setAnswered] = useState<Answered>()
  // Opening the page counts as looking. The dots stay until they leave.
  const [dots, setDots] = useState<string[]>([])
  useEffect(() => { if (unseen.length) { setDots((old) => [...old, ...unseen]); markSeen() } }, [unseen, markSeen])
  const gifts = cards(waiting)
  const clear = async () => {
    const keys = news.map((x) => x.key)
    if (await run(() => clearNews(keys))) setAnswered({ said: 'News cleared.', back: () => clearNews(keys, true) })
  }
  const nothing = circle && !gifts.length && !news.length
  return (
    <>
      <div className="page-top"><Back to="/" /><h1>Notifications</h1></div>
      {failed && <p className="problem">Couldn't check for news. <button className="quiet inline" onClick={reload}>Try again</button></p>}
      {!circle && !failed && <p className="empty" role="status">Looking…</p>}
      {nothing && <p className="empty">Nothing yet. When a friend suggests something or answers you, it shows up here.</p>}
      {gifts.length > 0 && (
        <section>
          <h2>Waiting for you</h2>
          <div className="post small">
            {gifts.map((x) => <Postcard key={x.title.id} {...x} onDone={setAnswered} />)}
          </div>
        </section>
      )}
      {news.length > 0 && (
        <section>
          <div className="row-head"><h2>News</h2><button className="btn" disabled={busy} onClick={clear} aria-label="Clear news">Clear</button></div>
          {problem && <p className="problem" role="alert">{problem}</p>}
          <ul className="panel">
            {news.map((x) => (
              <li key={x.key}>
                <Link className="row-item" to={`/title/${x.title.id}`}>
                  <Poster t={x.title} bare />
                  <span><b className="two-lines">{x.title.title}</b><small>{x.who.name} {did[x.what]}</small></span>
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
