import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ME, type Title } from './data'
import { recent, useAct, useGroups, type GroupState, type Night, type Seat } from './groups'
import { acted, listNames, part, standing } from './nightRules'
import { useStore } from './store'
import { Table } from './Table'
import { Ticket } from './Ticket'
import { Avatar, Glow, Icon, person, Poster, Scene } from './ui'

const words = {
  suggest: { now: 'suggestions are open', did: 'suggested', close: 'Close suggestions', keep: 'Keep suggestions open', miss: 'suggest a movie', next: 'Start crossing out' },
  cut: { now: 'cross-outs are open', did: 'crossed one out', close: 'Close cross-outs', keep: 'Keep cross-outs open', miss: 'cross one out', next: 'Start voting' },
  vote: { now: 'voting is open', did: 'voted', close: 'Close voting', keep: 'Keep voting open', miss: 'vote', next: 'Close voting and see the winner' },
} as const

export function NightTicket({ g, n, fresh }: { g: GroupState; n: Night; fresh?: boolean }) {
  if (!n.winner) return null
  return <Ticket t={n.winner} group={g.name} decided={n.decided ? Date.parse(n.decided) : undefined} people={n.seats.filter((s) => !s.away).map((s) => ({ id: s.id, part: part(s, n) }))} fresh={fresh} />
}

export function Result({ g, n, fresh, children }: { g: GroupState; n: Night; fresh?: boolean; children?: React.ReactNode }) {
  const crossed = n.seats.filter((s) => s.cut)
  if (!n.winner) return null
  return (
    <div className="result">
      <Glow t={n.winner} />
      <div className="hero result-hero"><Scene t={n.winner} />
        <div className="hero-text"><p>{g.name} {recent(n) ? 'is watching' : 'watched'}</p><h1 tabIndex={-1}>{n.winner.title}</h1></div>
      </div>
      <NightTicket g={g} n={n} fresh={fresh} />
      {n.tied && <p className="hint">It was a tie, so chance picked the winner.</p>}
      {crossed.length > 0 && <Crossed seats={crossed} n={n} />}
      <div className="actions"><Link className="btn main" to={`/title/${n.winner.id}`}>About the movie</Link>{children}</div>
    </div>
  )
}

function Crossed({ seats, n }: { seats: Seat[]; n: Night }) {
  return <p className="crossed-list">{seats.map((s) => <span key={s.id}><Avatar id={s.id} /> {person(s.id).name} crossed out <b>{n.titles.find((t) => t.id === s.cut)?.title}</b></span>)}</p>
}

/** Everyone in the group and what they have really done in this step. */
function Seats({ g, n }: { g: GroupState; n: Night }) {
  return (
    <ul className="seats" aria-label="Who has done this step">
      {g.people.map((p) => {
        const seat = n.seats.find((s) => s.id === p.id)
        const done = acted(n.step, seat)
        const state = seat?.away ? 'not tonight' : done ? words[n.step as 'cut'].did : 'not yet'
        return <li key={p.id} className={done ? 'done' : seat?.away ? 'away' : ''}><span><Avatar id={p.id} />{done && <Icon name="check" />}</span><b>{person(p.id).name}</b><small className="sr">{state}</small></li>
      })}
    </ul>
  )
}

/** Movies you can suggest: what is on the table, the shared list, and your own list. */
function useChoices(g: GroupState | undefined) {
  const { pending, items } = useStore()
  if (!g) return []
  const all = [...(g.tonight?.titles ?? []), ...g.shared.map((s) => s.title).filter((t) => items[t.id]?.status !== 'watched'), ...pending]
  return all.filter((t, i) => all.findIndex((x) => x.id === t.id) === i).slice(0, 15)
}

export function NightPage() {
  const { group: g, groups, loading, failed, reload } = useGroups()
  const { run, busy, problem, setProblem } = useAct()
  const choices = useChoices(g)
  const [picked, setPicked] = useState<string[]>()
  const [asking, setAsking] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [again, setAgain] = useState(false)
  const [fresh, setFresh] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)

  const n = g?.tonight
  const step = n?.step ?? 'suggest'
  const last = g?.past[0]
  const key = `${n?.id}-${step}`
  const before = useRef(key)
  useEffect(() => {
    if (before.current === key) return
    // The night moved on, here or on a friend's device. A first suggestion only gives the night its number.
    const started = before.current === 'undefined-suggest'
    if (!n && before.current.endsWith('-vote')) setFresh(true)
    before.current = key
    setPicked(undefined)
    setAsking(false)
    setClearing(false)
    if (!started) { scrollTo({ top: 0 }); heading.current?.focus() }
  }, [key, n])

  if (failed && !g) return <><h1>Movie night</h1><p className="problem">Couldn't open your group. <button className="quiet inline" onClick={reload}>Try again</button></p></>
  if (loading) return <p className="empty" role="status">Opening the table…</p>
  if (!g) return <><h1>Movie night</h1><p className="empty">{groups?.length === 0 && 'You need a group first.'} <Link to="/group">Start a group</Link></p></>
  if (!n && last && recent(last) && !again) {
    return <Result g={g} n={last} fresh={fresh}><button className="btn" onClick={() => { setFresh(false); setAgain(true) }}>Choose another movie</button></Result>
  }

  const at = n ? standing(g, n) : null
  const mySuggestions = at?.mine?.suggested ?? []
  const saved = step === 'suggest' ? mySuggestions : [step === 'cut' ? at?.mine?.cut : at?.mine?.ballot].filter((x): x is string => !!x)
  const chosen = picked ?? (step === 'cut' ? [] : saved)
  const pool = step === 'suggest' ? choices : at!.table
  const changed = [...chosen].sort().join() !== [...saved].sort().join()
  const names = pool.filter((t) => chosen.includes(t.id)).map((t) => t.title)
  const w = words[step as 'cut']
  const canAct = step !== 'cut' || (!at!.done && !at!.over)
  const others = n?.seats.filter((s) => s.id !== ME && acted(step, s)).map((s) => s.name) ?? []

  function choose(t: Title) {
    if (busy || !canAct) return
    setAsking(false)
    setProblem('')
    if (step !== 'suggest') return setPicked([t.id])
    const without = chosen.filter((id) => id !== t.id)
    // One tap more than allowed replaces the older choice.
    setPicked(chosen.includes(t.id) ? without : [...without, t.id].slice(-g!.most))
  }

  async function act() {
    const ok = step === 'suggest'
      ? await run('suggest', { g: g!.id, picks: pool.filter((t) => chosen.includes(t.id)) })
      : await run(step === 'cut' ? 'cross_out' : 'cast_vote', { r: n!.id, t: chosen[0] })
    if (ok) setPicked(undefined)
  }

  async function moveOn() {
    if (at!.missing.length && !asking) return setAsking(true)
    await run('move_on', { r: n!.id, from_step: step })
    setAsking(false)
  }

  const title = !canAct ? (at!.over ? 'Two movies are left' : "You've crossed one out")
    : !changed && at?.done ? (step === 'suggest' ? (saved.length > 1 ? 'Your movies are on the table' : 'Your movie is on the table') : "You've voted")
    : { suggest: g.most === 1 ? 'Suggest a movie' : 'Suggest up to two movies', cut: 'Cross one out', vote: 'Now vote', done: '' }[step]
  const hint = at?.over ? 'Both of them stay. Time to vote.' : at?.done && at.missing.length ? `${at.missing.length > 3 ? `${at.missing.length} friends` : listNames(at.missing.map((p) => p.name))} ${at.missing.length > 1 ? "haven't" : "hasn't"} ${step === 'cut' ? 'crossed one out' : step === 'vote' ? 'voted' : 'suggested anything'} yet.`
    : { suggest: 'From your list and the shared list.', cut: 'Each person can remove one, until two movies are left.', vote: 'One each. You can change it until voting closes. A tie is settled by chance.', done: '' }[step]

  const offer = changed && chosen.length > 0 && canAct
  const waiting = { people: 'Waiting for one more friend', movies: 'You need two different movies', votes: 'Waiting for one more vote' }
  const crossedOut = n && step !== 'suggest' ? n.titles.filter((t) => !at!.table.includes(t)) : []

  return (
    <div className="voting">
      <Glow t={pool.find((t) => t.id === chosen[0]) ?? pool[0]} />
      <div className="steps"><span>Step {['suggest', 'cut', 'vote'].indexOf(step) + 1} of 3</span><Link to="/">Finish later</Link></div>
      {n && (
        <div className="catch-up glass" role="status">
          <small>Tonight, {w.now}</small>
          <strong>{n.titles.length} {n.titles.length === 1 ? 'movie' : 'movies'} suggested{others.length > 0 && step !== 'suggest' ? `. ${others.length > 3 ? `${others.length} friends` : listNames(others)} ${w.did}` : ''}.</strong>
          <Seats g={g} n={n} />
          {n.undo && <button className="btn" disabled={busy} onClick={() => run('undo_move', { r: n.id })}>Undo, go back one step</button>}
        </div>
      )}
      <h1 ref={heading} tabIndex={-1}>{title}</h1>
      <p className="hint">{hint}</p>
      {pool.length > 0 ? (
        <Table key={key} items={pool} chosen={chosen} by={(id) => n?.seats.filter((s) => s.suggested.includes(id)).map((s) => s.id) ?? []} onPick={choose} label={title} />
      ) : <p className="empty">Your list and the shared list are empty.</p>}
      {step === 'suggest' && <p className="other"><Link to="/search">Search for another movie</Link></p>}
      {crossedOut.length > 0 && <Crossed seats={n!.seats.filter((s) => s.cut)} n={n!} />}
      {n && (
        <div className="night-end">
          {!at!.mine && <button className="quiet" disabled={busy} onClick={() => run('not_tonight', { r: n.id })}>Not tonight</button>}
          {at!.mine?.away && <p className="empty">You said not tonight. You can still take part.</p>}
          {at!.mine && !at!.mine.away && (clearing
            ? <span className="pair"><button className="btn danger" disabled={busy} onClick={() => run('clear_table', { r: n.id })}>Cancel for everyone</button><button className="btn" onClick={() => setClearing(false)}>Keep it</button></span>
            : <button className="quiet" onClick={() => setClearing(true)}>Cancel this movie night</button>)}
        </div>
      )}
      <Under items={crossedOut} />
      <div className={`edge glass ${asking ? 'asking' : ''}`}>
        <Under items={crossedOut} bent />
        {problem && <p className="edge-note" role="alert">{problem}</p>}
        {asking ? (
          <>
            <p className="edge-note" role="alert">{listNames(at!.missing.map((p) => p.name))} won't get to {w.miss} tonight.</p>
            <button className="btn main" disabled={busy} onClick={moveOn}><span>{w.close}</span></button>
            <button className="btn" onClick={() => setAsking(false)}><span>{w.keep}</span></button>
          </>
        ) : offer ? (
          <button className="btn main" disabled={busy} onClick={act}><span>{{ suggest: `Suggest ${names.join(' and ')}`, cut: `Cross out ${names[0]}`, vote: `Vote for ${names[0]}`, done: '' }[step]}</span></button>
        ) : at?.canMove && (at.done || at.over) ? (
          <button className="btn main" disabled={busy} onClick={moveOn}><span>{w.next}</span></button>
        ) : (
          <button className="btn main" disabled><span>{at?.done && at.needs ? waiting[at.needs] : { suggest: 'Choose a movie', cut: 'Choose one to cross out', vote: 'Choose one to vote for', done: '' }[step]}</span></button>
        )}
      </div>
    </div>
  )
}

function Under({ items, bent = false }: { items: Title[]; bent?: boolean }) {
  return <div className={`under ${bent ? 'bent' : ''}`} aria-hidden="true">{items.slice(0, 5).map((t) => <Poster key={t.id} t={t} bare />)}</div>
}

/** On a movie's page: put it on tonight's table straight away. */
export function SuggestTonight({ t }: { t: Title }) {
  const { group: g } = useGroups()
  const { run, busy, problem } = useAct()
  const n = g?.tonight
  if (!g || (n && n.step !== 'suggest')) return null
  const mine = n?.seats.find((s) => s.id === ME)?.suggested ?? []
  if (mine.includes(t.id)) return <Link className="btn" to="/vote"><Icon name="check" />Suggested for tonight</Link>
  const kept = mine.slice(-(g.most - 1) || mine.length)
  const dropped = mine.filter((id) => !kept.includes(id)).map((id) => n!.titles.find((x) => x.id === id)?.title)
  return (
    <>
      <button className="btn" disabled={busy} onClick={() => run('suggest', { g: g.id, picks: [...n?.titles.filter((x) => kept.includes(x.id)) ?? [], t] })}>
        <Icon name="plus" />Suggest for tonight{dropped.length > 0 && ` instead of ${dropped[0]}`}
      </button>
      {problem && <p className="problem" role="alert">{problem}</p>}
    </>
  )
}
