import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Title } from './data'
import { useOnce, usePeople, type Tip } from './people'
import { became, Undo, type Answered } from './Postcard'
import { useStore } from './store'
import { Avatar, Back, Glow, Icon, PosterLink, Scene, Shelf } from './ui'

/** Everything between you and one friend: what you suggested to each other, and what came of it. */
export function FriendPage() {
  const { circle, choose, takeBack, endFriend } = usePeople()
  const { items } = useStore()
  const { run, busy, problem } = useOnce()
  const [answered, setAnswered] = useState<Answered>()
  const [removing, setRemoving] = useState(false)
  const go = useNavigate()
  const { id } = useParams()
  const friend = circle?.friends.find((p) => p.id === id)
  const theirs = circle?.sent.filter((x) => x.who.id === friend?.id) ?? []
  const yours = circle?.received.filter((x) => x.who.id === friend?.id) ?? []
  if (!circle) return <p className="empty" role="status">Opening…</p>
  if (!friend) return <><h1>Not found</h1><p className="empty">You are not friends here any more. <Link to="/friends">Back to Friends</Link></p></>

  const mine = (t: Title, answer: Tip['answer']) => {
    if (answer === 'new') return <span className="gold-text">Waiting for you</span>
    const x = items[t.id]
    if (x?.rating) return <span className="gold" role="img" aria-label={`You gave it ${x.rating} of 5 stars`}>{'★'.repeat(x.rating)}</span>
    return x?.status === 'watched' ? 'You watched it' : x ? 'On your list' : 'Off your list'
  }
  const front = [...yours, ...theirs].find((x) => x.title.scene)?.title
  return (
    <>
      <Glow t={front} />
      <section className={`hero list-hero friend-hero ${front ? '' : 'bare'}`}>
        {front && <Scene t={front} />}
        <Back to="/friends" />
        <div className="hero-text">
          <Avatar id={friend.id} />
          <h1>{friend.name}</h1>
          <div className="actions">
            <Link className="btn main" to="/search" onClick={() => choose(friend.id)}><Icon name="send" />Suggest something</Link>
            {friend.stats_open && <Link className="btn" to={`/stats/${friend.id}`}>Stats</Link>}
          </div>
          {!friend.stats_open && <p className="empty">{friend.name} keeps their stats private.</p>}
        </div>
      </section>
      {problem && <p className="problem" role="alert">{problem}</p>}
      {!theirs.length && !yours.length && <p className="empty">Nothing here yet. When one of you suggests something, it shows up here.</p>}
      {(yours.length > 0 || theirs.length > 0) && (
        <section>
          <h2>{friend.name} suggested to you</h2>
          {!yours.length && <p className="empty">Nothing yet.</p>}
          <Shelf>{yours.map((x) => <div key={x.title.id}><PosterLink t={x.title} note={<span><b className="two-lines">{x.title.title}</b>{mine(x.title, x.answer)}</span>} /></div>)}</Shelf>
        </section>
      )}
      {(yours.length > 0 || theirs.length > 0) && (
        <section>
          <h2>You suggested to {friend.name}</h2>
          {!theirs.length && <p className="empty">Nothing yet.</p>}
          <Shelf>
            {theirs.map((x) => (
              <div key={x.title.id}>
                <PosterLink t={x.title} note={<span><b className="two-lines">{x.title.title}</b>{became[x.answer]}</span>} />
                {x.answer === 'new' && <button className="light" disabled={busy} aria-label={`Take back ${x.title.title}`} onClick={async () => { if (await run(() => takeBack(friend.id, x.title.id))) setAnswered({ said: `You took back ${x.title.title}.` }) }}>Take back</button>}
              </div>
            ))}
          </Shelf>
        </section>
      )}
      <div className="leave">
        {removing
          ? <><p>You won't see each other's suggestions any more.</p><div className="actions"><button className="btn danger" disabled={busy} onClick={async () => { if (await run(() => endFriend(friend))) go('/friends', { replace: true }) }}>Remove {friend.name}</button><button className="btn" onClick={() => setRemoving(false)}>Keep</button></div></>
          : <button className="light" onClick={() => setRemoving(true)}>Remove friend</button>}
      </div>
      <Undo answered={answered} onDone={setAnswered} />
    </>
  )
}
