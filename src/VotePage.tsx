import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { byId, friends, groupName, ME, type Title } from './data'
import { useStore } from './store'
import { Table } from './Table'
import { SampleTicket } from './Ticket'
import { Avatar, Glow, person, Poster, Scene } from './ui'
import { afterCuts, candidates, MAX_NOMINATIONS, pickWinner, type ByMember } from './vote'

const heads = {
  suggest: ['Put up to two on the table', 'Your friends already chose theirs.'],
  cut: ['Cross one out', 'Everyone removes one movie.'],
  vote: ['Now vote', 'One each. A tie is settled by chance.'],
  result: ['Tonight', ''],
} as const

/** The sample friends decide by a fixed rule: never against their own suggestions. */
function friendCuts(all: string[], picks: ByMember<string[]>): ByMember<string> {
  const out: ByMember<string> = {}
  for (const f of friends) {
    const target = [...all].reverse().find((id) => !picks[f.id]!.includes(id) && !Object.values(out).includes(id))
    if (target) out[f.id] = target
  }
  return out
}

const known = (ids: string[]) => ids.map(byId).filter((t): t is Title => !!t)
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** The vote with the sample club, for people looking around without an account. */
export function SampleVote() {
  const { vote, setVote, resetVote, group, picks } = useStore()
  const [sliding, setSliding] = useState(false)
  const [fresh, setFresh] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const edge = useRef<HTMLDivElement>(null)
  const first = useRef(true)

  useEffect(() => {
    if (first.current) first.current = false
    else heading.current?.focus()
  }, [vote.step])

  const all = candidates({ ...picks, [ME]: vote.suggested })
  const cuts: ByMember<string> = vote.cut ? { [ME]: vote.cut, ...friendCuts(all.filter((id) => id !== vote.cut), picks) } : {}
  const left = vote.cut ? afterCuts(all, cuts) : all
  const crossed = all.filter((id) => !left.includes(id))
  const ballots: ByMember<string> = Object.fromEntries(friends.map((f) => [f.id, picks[f.id]!.find((id) => left.includes(id)) ?? left[0] ?? '']))
  if (vote.ballot) ballots[ME] = vote.ballot

  const pool = known(vote.step === 'suggest' ? group.map((g) => g.id) : vote.step === 'cut' ? all : left)
  const chosen = vote.step === 'suggest' ? vote.suggested : [vote.step === 'cut' ? vote.cut : vote.ballot].filter((x): x is string => !!x)
  const picked = byId(chosen[0] ?? '')
  const winner = byId(vote.winner ?? '')

  const by = (id: string) => [...friends.filter((f) => picks[f.id]!.includes(id)).map((f) => f.id), ...(vote.step !== 'suggest' && vote.suggested.includes(id) ? [ME] : [])]
  const cutter = (id: string) => Object.keys(cuts).find((who) => cuts[who] === id)

  function choose({ id }: Title) {
    if (sliding) return
    if (vote.step === 'suggest') setVote({ suggested: vote.suggested.includes(id) ? vote.suggested.filter((x) => x !== id) : [...vote.suggested, id] })
    else setVote(vote.step === 'cut' ? { cut: id } : { ballot: id })
  }

  /** Crossed-out posters slide off the table and under the glass edge. */
  async function slideAway() {
    const to = edge.current?.getBoundingClientRect()
    if (!to || calm()) return
    setSliding(true)
    const mine = [...crossed].sort((a, b) => Number(b === vote.cut) - Number(a === vote.cut))
    await Promise.allSettled(mine.map((id, i) => {
      const card = document.querySelector<HTMLElement>(`[data-card="${id}"]`)
      if (!card) return
      card.classList.add('crossed')
      const r = card.getBoundingClientRect()
      const x = innerWidth / 2 - (r.left + r.width / 2) + (i - (mine.length - 1) / 2) * 60
      return card.animate(
        [{ translate: '0 0' }, { translate: '0 -10px', offset: 0.35 }, { translate: `${x}px ${to.top - r.top + 8}px`, scale: '0.7' }],
        { duration: 620, delay: i * 90, easing: 'cubic-bezier(0.5, 0, 0.3, 1)', fill: 'forwards' },
      ).finished
    }))
    setSliding(false)
  }

  async function next() {
    if (vote.step === 'suggest') setVote({ step: 'cut' })
    else if (vote.step === 'cut') {
      await slideAway()
      setVote({ step: 'vote' })
      scrollTo({ top: 0 })
    } else {
      const w = pickWinner(left, ballots)
      if (!w) return
      setFresh(true)
      setVote({ step: 'result', winner: w.id, tied: w.tied, ballots, decided: Date.now() })
      scrollTo({ top: 0 })
    }
  }

  if (vote.step === 'result' && winner) {
    return (
      <div className="result">
        <Glow t={winner} />
        <div className="hero result-hero"><Scene t={winner} />
          <div className="hero-text">
            <p>{groupName} is watching</p>
            <h1 ref={heading} tabIndex={-1}>{winner.title}</h1>
          </div>
        </div>
        <SampleTicket t={winner} vote={vote} fresh={fresh} />
        {vote.tied && <p className="hint">It was a tie, so chance decided.</p>}
        <div className="actions">
          <Link className="btn main" to={`/title/${winner.id}`}>About the movie</Link>
          <button className="btn" onClick={() => { setFresh(false); resetVote() }}>Vote again</button>
        </div>
      </div>
    )
  }

  const [title, hint] = heads[vote.step]
  const under = vote.step === 'vote' ? known(crossed) : []
  const action = {
    suggest: vote.suggested.length ? `Suggest ${known(vote.suggested).map((t) => t.title).join(' and ')}` : 'Skip, I have no suggestion',
    cut: picked ? `Cross out ${picked.title}` : 'Choose one to cross out',
    vote: picked ? `Vote for ${picked.title}` : 'Choose one to vote for',
    result: '',
  }[vote.step]

  return (
    <div className="voting">
      <Glow t={picked ?? pool[0]} />
      <div className="steps"><span>Step {['suggest', 'cut', 'vote'].indexOf(vote.step) + 1} of 3</span><Link to="/group">Finish later</Link></div>
      <h1 ref={heading} tabIndex={-1}>{title}</h1>
      <p className="hint">{hint}</p>
      <Table
        key={vote.step}
        items={pool}
        chosen={chosen}
        by={by}
        onPick={choose}
        label={title}
        locked={(id) => vote.step === 'suggest' && vote.suggested.length >= MAX_NOMINATIONS && !vote.suggested.includes(id)}
      />
      {under.length > 0 && (
        <p className="crossed-list">{under.map((t) => <span key={t.id}><Avatar id={cutter(t.id) ?? ''} /> {person(cutter(t.id) ?? '').name} crossed out <b>{t.title}</b></span>)}</p>
      )}
      <Under items={under} />
      <div className="edge glass" ref={edge}>
        {/* The same posters again, shifted and a little larger, the way thick glass bends what is under it. */}
        <Under items={under} bent />
        <button className="btn main" disabled={sliding || (vote.step !== 'suggest' && !picked)} onClick={next}><span>{action}</span></button>
      </div>
    </div>
  )
}

function Under({ items, bent = false }: { items: Title[]; bent?: boolean }) {
  return <div className={`under ${bent ? 'bent' : ''}`} aria-hidden="true">{items.map((t) => <Poster key={t.id} t={t} bare />)}</div>
}
