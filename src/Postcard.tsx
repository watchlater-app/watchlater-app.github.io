import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { Title } from './data'
import { listNames } from './nightRules'
import { cards, useOnce, usePeople, type Tip } from './people'
import { Avatar, facts, Icon, Poster } from './ui'

const senders = (tips: Tip[]) => listNames(tips.map((x) => x.who.name))

/** The friend's words, signed with their name. */
function Notes({ tips }: { tips: Tip[] }) {
  return tips.map((x) => (
    <figure key={x.who.id} className="note">
      {x.note && <blockquote>{x.note}</blockquote>}
      <figcaption><Avatar id={x.who.id} />{x.who.name}</figcaption>
    </figure>
  ))
}

/** A movie from a friend: the poster is the gift, the note is why, and their character is the stamp. */
export function Postcard({ title: t, tips, onDone }: ReturnType<typeof cards>[number] & { onDone: (said: string) => void }) {
  const { answer } = usePeople()
  const { run, busy, problem } = useOnce()
  const reply = async (what: 'added' | 'seen' | 'no', said: string) => { if (await run(() => answer(t.id, what))) onDone(said) }
  return (
    <article className="postcard glass">
      <Link to={`/title/${t.id}`} aria-label={`About ${t.title}`}><Poster t={t} bare /></Link>
      <div>
        <h2><Link to={`/title/${t.id}`}>{t.title}</Link></h2>
        <p className="meta">{facts(t)}</p>
        <Notes tips={tips} />
        <div className="actions">
          <button className="btn main" disabled={busy} onClick={() => reply('added', `${t.title} is on your list.`)}>Add to my list</button>
          <button className="btn" disabled={busy} onClick={() => reply('seen', `${t.title} is marked as watched.`)}>Seen it</button>
          <button className="btn" disabled={busy} onClick={() => reply('no', `${t.title} is gone. Nobody is told.`)}>Not for me</button>
        </div>
        {problem && <p className="problem" role="alert">{problem}</p>}
      </div>
    </article>
  )
}

/** On a movie's page: who suggested it and why. It stays there after it is on the list. */
export function FromFriends({ t }: { t: Title }) {
  const { circle, answer } = usePeople()
  const { run, busy, problem } = useOnce()
  const tips = circle?.received.filter((x) => x.title.id === t.id) ?? []
  if (!tips.length) return null
  return (
    <section className="from-friends">
      <h2>{senders(tips)} picked this for you</h2>
      <Notes tips={tips} />
      {tips.some((x) => x.answer === 'new') && <button className="quiet left" disabled={busy} onClick={() => run(() => answer(t.id, 'no'))}>Not for me</button>}
      {problem && <p className="problem" role="alert">{problem}</p>}
    </section>
  )
}

const MOST = 200
/** What became of a suggestion, in the sender's words. */
const became = { new: 'No answer yet', added: 'On their list', seen: 'Had already seen it', watched: 'Watched it' }

/** On a movie's page: send it to one friend, with a note on why. */
export function Suggest({ t, onSent }: { t: Title; onSent: (said: string) => void }) {
  const { circle, suggest } = usePeople()
  const { run, busy, problem } = useOnce()
  const friends = circle?.friends ?? []
  const [to, setTo] = useState(friends.length === 1 ? friends[0]!.id : '')
  const had = (id: string) => circle?.sent.find((x) => x.who.id === id && x.title.id === t.id)
  const [note, setNote] = useState(had(to)?.note ?? '')
  const friend = friends.find((p) => p.id === to)
  const before = friend && had(friend.id)

  if (!circle) return <p className="empty" role="status">Loading your friends…</p>
  if (!friends.length) return <p className="empty suggest">You need a friend here first. <Link to="/friends">Add a friend</Link></p>

  async function send(e: FormEvent) {
    e.preventDefault()
    if (friend && await run(() => suggest(friend.id, t, note))) onSent(before ? `Your note to ${friend.name} is changed.` : `Sent to ${friend.name}. It's on their Home now.`)
  }

  return (
    <form className="suggest" onSubmit={send}>
      <fieldset>
        <legend>Who came to mind?</legend>
        {friends.map((p) => (
          <label key={p.id} className="friend">
            <input type="radio" name="friend" checked={p.id === to} onChange={() => { setTo(p.id); setNote(had(p.id)?.note ?? '') }} />
            <Avatar id={p.id} /><span>{p.name}{had(p.id) && <small>{became[had(p.id)!.answer]}</small>}</span>
          </label>
        ))}
      </fieldset>
      {before && before.answer !== 'new' && <p className="empty">{friend!.name} already answered this one.</p>}
      {friend && (!before || before.answer === 'new') && (
        <>
          <label className="labelled">
            <span>Why would {friend.name} like it? <small>You can leave this empty</small></span>
            <textarea className="field" rows={3} maxLength={MOST} value={note} onChange={(e) => setNote(e.target.value)} placeholder="I thought of you because…" />
            <small className="count">{note.length} of {MOST}</small>
          </label>
          {problem && <p className="problem" role="alert">{problem}</p>}
          <button className="btn main" disabled={busy}><Icon name="send" />{busy ? 'Sending…' : before ? 'Change the note' : `Send to ${friend.name}`}</button>
          <p className="empty">{friend.name} decides. You'll see if they add or watch it.</p>
        </>
      )}
    </form>
  )
}

/** What someone suggested to their friends, and what became of it. */
export function Sent() {
  const { circle, takeBack } = usePeople()
  const { run, busy, problem } = useOnce()
  if (!circle?.sent.length) return null
  return (
    <section>
      <h2>You suggested</h2>
      <p className="empty">Each one leaves this list by itself: after 30 days if they answered, after 60 if not.</p>
      {problem && <p className="problem" role="alert">{problem}</p>}
      {circle.sent.map((x) => (
        <div key={x.who.id + x.title.id} className="line sent">
          <Link to={`/title/${x.title.id}`}><Poster t={x.title} bare /><span><b className="two-lines">{x.title.title}</b><small><Avatar id={x.who.id} /> {x.who.name}. {became[x.answer]}</small></span></Link>
          {x.answer === 'new' && <button className="btn" disabled={busy} aria-label={`Take back ${x.title.title} from ${x.who.name}`} onClick={() => run(() => takeBack(x.who.id, x.title.id))}>Take back</button>}
        </div>
      ))}
    </section>
  )
}
