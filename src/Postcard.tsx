import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { Title } from './data'
import { listNames } from './nightRules'
import type { Item } from './list'
import { cards, useOnce, usePeople, type Tip } from './people'
import { useStore } from './store'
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
export function Postcard({ title: t, tips, onDone }: ReturnType<typeof cards>[number] & { onDone: (x: Answered) => void }) {
  const { answer } = usePeople()
  const mine = useStore().items[t.id]
  const { run, busy, problem } = useOnce()
  const reply = async (what: 'added' | 'seen' | 'no', said: string) => { if (await run(() => answer(t.id, what))) onDone({ said, t, before: mine }) }
  return (
    <article className="postcard glass">
      <Link to={`/title/${t.id}`} aria-label={`About ${t.title}`}><Poster t={t} bare /></Link>
      <div>
        <h2><Link to={`/title/${t.id}`}>{t.title}</Link></h2>
        <p className="meta">{facts(t)}</p>
        <Notes tips={tips} />
        {mine && <p className="already">{mine.status === 'watched' ? 'You already watched this' : 'Already on your list'}</p>}
        <div className="actions">
          {mine?.status !== 'watched' && <button className="btn main" disabled={busy} onClick={() => reply('added', `${t.title} is on your list.`)}>{mine ? 'Keep it' : 'Add to my list'}</button>}
          <button className={mine?.status === 'watched' ? 'btn main' : 'btn'} disabled={busy} onClick={() => reply('seen', `${t.title} is marked as watched.`)}>Seen it</button>
          <button className="btn" disabled={busy} onClick={() => reply('no', `${t.title} is gone. Nobody is told.`)}>Not for me</button>
        </div>
        {problem && <p className="problem" role="alert">{problem}</p>}
      </div>
    </article>
  )
}

export interface Answered { said: string; t?: Title; /** What the list had before the answer. */ before?: Item; /** How to undo something that isn't an answer. */ back?: () => Promise<void> }

/** Says what just happened, and lets them take back a wrong press. It goes away by itself. */
export function Undo({ answered, onDone }: { answered?: Answered; onDone: (x?: Answered) => void }) {
  const { undoAnswer } = usePeople()
  const { setStatus, items } = useStore()
  const { run, busy, problem } = useOnce()
  const box = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (!answered) return
    // The button they pressed is gone, so keyboards and screen readers continue here.
    box.current?.focus({ preventScroll: true })
    const timer = setTimeout(() => onDone(undefined), 12_000)
    return () => clearTimeout(timer)
  }, [answered])
  if (!answered) return null
  const { said, t, before, back } = answered
  const undo = async (t: Title) => {
    if (!await run(() => undoAnswer(t.id))) return
    if (items[t.id]?.status !== before?.status) setStatus(t, before?.status ?? null)
    onDone({ said: `${t.title} is back.` })
  }
  return <p ref={box} tabIndex={-1} className="toast undo glass" role="status"><span>{problem || said}</span>{(t || back) && !problem && <button className="btn" disabled={busy} onClick={async () => { if (t) undo(t); else if (back && await run(back)) onDone(undefined) }}>Undo</button>}</p>
}

/** On a movie's page: who suggested it and why. It stays there after it is on the list. */
export function FromFriends({ t }: { t: Title }) {
  const { circle, answer } = usePeople()
  const { items } = useStore()
  const { run, busy, problem } = useOnce()
  const [answered, setAnswered] = useState<Answered>()
  const tips = circle?.received.filter((x) => x.title.id === t.id) ?? []
  if (!tips.length) return <Undo answered={answered} onDone={setAnswered} />
  return (
    <section className="from-friends">
      <h2>{senders(tips)} picked this for you</h2>
      <Notes tips={tips} />
      {tips.some((x) => x.answer === 'new') && <button className="quiet left" disabled={busy} onClick={async () => { if (await run(() => answer(t.id, 'no'))) setAnswered({ said: `${t.title} is gone from your Home. Nobody is told.`, t, before: items[t.id] }) }}>Not for me</button>}
      {problem && <p className="problem" role="alert">{problem}</p>}
    </section>
  )
}

const MOST = 200
/** What became of a suggestion, in the sender's words. */
export const became = { new: 'No answer yet', added: 'On their list', seen: 'Had already seen it', watched: 'Watched it' }

/** On a movie's page: send it to one friend, with a note on why. */
export function Suggest({ t, onSent }: { t: Title; onSent: (said: string) => void }) {
  const { circle, suggest, choosingFor, choose } = usePeople()
  const { run, busy, problem } = useOnce()
  const friends = circle?.friends ?? []
  const [to, setTo] = useState(choosingFor?.id ?? (friends.length === 1 ? friends[0]!.id : ''))
  const had = (id: string) => circle?.sent.find((x) => x.who.id === id && x.title.id === t.id)
  const [note, setNote] = useState(had(to)?.note ?? '')
  const friend = friends.find((p) => p.id === to)
  const before = friend && had(friend.id)

  if (!circle) return <p className="empty" role="status">Loading your friends…</p>
  if (!friends.length) return <p className="empty suggest">You need a friend here first. <Link to="/friends">Add a friend</Link></p>

  async function send(e: FormEvent) {
    e.preventDefault()
    if (!friend || !await run(() => suggest(friend.id, t, note))) return
    choose(undefined)
    onSent(before ? `Your note to ${friend.name} is changed.` : `Sent to ${friend.name}. It's on their Home now.`)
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
