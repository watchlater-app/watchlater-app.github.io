import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { byId, friends, groupName, ME, type Title } from './data'
import { useStore } from './store'
import { Glow, People, Poster, Scene } from './ui'
import { afterCuts, candidates, countVotes, MAX_NOMINATIONS, pickWinner, type ByMember } from './vote'

const heads = {
  suggest: ['Suggest up to two', 'Pick from the shared list.'],
  cut: ['Cross one out', 'Which one do you not want tonight?'],
  vote: ['Now vote', 'One each. A tie is settled by chance.'],
  result: ['Tonight', ''],
} as const

/** The sample friends decide by a fixed rule: never against their own suggestions. */
function friendCuts(all: string[]): ByMember<string> {
  const out: ByMember<string> = {}
  for (const f of friends) {
    const target = [...all].reverse().find((id) => !f.suggests.includes(id) && !Object.values(out).includes(id))
    if (target) out[f.id] = target
  }
  return out
}

export function VotePage() {
  const { vote, setVote, resetVote, group } = useStore()
  const heading = useRef<HTMLHeadingElement>(null)
  const first = useRef(true)

  useEffect(() => {
    if (first.current) first.current = false
    else heading.current?.focus()
  }, [vote.step])

  const all = candidates({ ...Object.fromEntries(friends.map((f) => [f.id, f.suggests])), [ME]: vote.suggested })
  const left = vote.cut ? afterCuts(all, { [ME]: vote.cut, ...friendCuts(all.filter((id) => id !== vote.cut)) }) : all
  const ballots: ByMember<string> = Object.fromEntries(friends.map((f) => [f.id, f.suggests.find((id) => left.includes(id)) ?? left[0] ?? '']))
  if (vote.ballot) ballots[ME] = vote.ballot

  const pool = vote.step === 'suggest' ? group.map((g) => g.id) : vote.step === 'cut' ? all : left
  const chosen = vote.step === 'suggest' ? vote.suggested : [vote.step === 'cut' ? vote.cut : vote.ballot]

  function choose(id: string) {
    if (vote.step === 'suggest') {
      const has = vote.suggested.includes(id)
      if (!has && vote.suggested.length >= MAX_NOMINATIONS) return
      setVote({ suggested: has ? vote.suggested.filter((x) => x !== id) : [...vote.suggested, id] })
    } else setVote(vote.step === 'cut' ? { cut: id } : { ballot: id })
  }

  function next() {
    if (vote.step === 'suggest') setVote({ step: 'cut' })
    else if (vote.step === 'cut') setVote({ step: 'vote' })
    else {
      const w = pickWinner(left, ballots)
      if (w) setVote({ step: 'result', winner: w.id, tied: w.tied })
    }
  }

  const [title, hint] = heads[vote.step]
  const winner = byId(vote.winner ?? '')

  if (vote.step === 'result' && winner) {
    const counts = countVotes(left, ballots)
    return (
      <div className="result">
        <Glow t={winner} />
        <div className="hero result-hero"><Scene t={winner} />
          <div className="hero-text">
            <p>{groupName} is watching</p>
            <h1 ref={heading} tabIndex={-1}>{winner.title}</h1>
          </div>
        </div>
        <Link to={`/title/${winner.id}`} className="winner"><Poster t={winner} /></Link>
        {vote.tied && <p>It was a tie, so chance decided.</p>}
        <ul className="tally glass">
          {left.map(byId).filter((t): t is Title => !!t).sort((a, b) => counts[b.id]! - counts[a.id]!).map((t) => (
            <li key={t.id}><span>{t.title}</span><People ids={Object.entries(ballots).filter(([, v]) => v === t.id).map(([who]) => who)} /></li>
          ))}
        </ul>
        <button className="btn" onClick={resetVote}>Start again</button>
      </div>
    )
  }

  return (
    <>
      <Glow t={byId(chosen.at(-1) ?? '') ?? byId(pool[0] ?? '')} />
      <div className="steps"><span>Step {['suggest', 'cut', 'vote'].indexOf(vote.step) + 1} of 3</span><Link to="/group">Finish later</Link></div>
      <h1 ref={heading} tabIndex={-1}>{title}</h1>
      <p className="hint">{hint}</p>
      <div className={`grid pick pick-${vote.step} ${pool.length < 5 ? 'few' : ''}`}>
        {pool.map((id) => {
          const t = byId(id)
          if (!t) return null
          const on = chosen.includes(id)
          const by = friends.filter((f) => f.suggests.includes(id)).map((f) => f.id)
          if (vote.step !== 'suggest' && vote.suggested.includes(id)) by.push(ME)
          return (
            <button key={id} className="pick-one" aria-pressed={on} aria-label={t.title} disabled={vote.step === 'suggest' && !on && vote.suggested.length >= MAX_NOMINATIONS} onClick={() => choose(id)}>
              <Poster t={t}><People ids={by} /></Poster>
            </button>
          )
        })}
      </div>
      <div className="dock glass">
        <span role="status">{vote.step === 'suggest' ? `${vote.suggested.length} of ${MAX_NOMINATIONS} chosen` : byId(chosen[0] ?? '')?.title ?? 'Choose one'}</span>
        <button className="btn main" disabled={vote.step !== 'suggest' && !chosen[0]} onClick={next}>{{ suggest: vote.suggested.length ? 'Next' : 'Skip', cut: 'Cross it out', vote: 'Vote', result: '' }[vote.step]}</button>
      </div>
    </>
  )
}
