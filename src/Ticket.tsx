import type { CSSProperties } from 'react'
import { byId, friends, groupName, ME, type Title } from './data'
import { useStore, type VoteState } from './store'
import { Avatar, person, Poster } from './ui'

/** What the group gets at the end: tonight's movie, signed by everyone who voted. */
export function Ticket({ t, vote, fresh = false }: { t: Title; vote: VoteState; fresh?: boolean }) {
  const { picks } = useStore()
  const part = (id: string) => {
    const suggested = id === ME ? vote.suggested : picks[id] ?? []
    if (suggested.includes(t.id)) return 'Suggested it'
    if (!vote.ballots) return ''
    const ballot = vote.ballots[id]
    if (ballot === t.id) return 'Voted for it'
    return ballot ? `Voted for ${byId(ballot)?.title}` : ''
  }
  const night = vote.decided && new Date(vote.decided).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <div className={`ticket ${fresh ? 'fresh' : ''}`}>
      <div className="ticket-top">
        <Poster t={t} bare />
        <div>
          <small>{groupName}</small>
          <strong>{t.title}</strong>
          <span>{t.minutes ? `${Math.floor(t.minutes / 60)} h ${t.minutes % 60} min` : t.kind}</span>
          {night && <span>{night}</span>}
        </div>
      </div>
      <ul className="ticket-stub">
        {[ME, ...friends.map((f) => f.id)].map((id, i) => (
          <li key={id} style={{ '--i': i } as CSSProperties}><Avatar id={id} /><b>{person(id).name}</b><small>{part(id)}</small></li>
        ))}
      </ul>
    </div>
  )
}
