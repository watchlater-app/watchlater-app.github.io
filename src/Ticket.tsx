import type { CSSProperties } from 'react'
import { byId, friends, groupName, ME, type Title } from './data'
import { useStore, type VoteState } from './store'
import { Avatar, facts, person, Poster } from './ui'

interface Props { t: Title; group: string; decided?: number; people: { id: string; part: string }[]; fresh?: boolean }

/** What the group gets at the end: tonight's movie, signed by everyone who took part. */
export function Ticket({ t, group, decided, people, fresh = false }: Props) {
  const night = decided && new Date(decided).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <div className={`ticket ${fresh ? 'fresh' : ''}`}>
      <div className="ticket-top">
        <Poster t={t} bare />
        <div>
          <small>{group}</small>
          <strong>{t.title}</strong>
          <span>{facts(t)}</span>
          {night && <span>{night}</span>}
        </div>
      </div>
      <ul className={`ticket-stub ${people.length > 5 ? 'many' : ''}`}>
        {people.map(({ id, part }, i) => (
          <li key={id} style={{ '--i': i } as CSSProperties}><Avatar id={id} /><b>{person(id).name}</b><small>{part}</small></li>
        ))}
      </ul>
    </div>
  )
}

/** The ticket of the sample film club. */
export function SampleTicket({ t, vote, fresh }: { t: Title; vote: VoteState; fresh?: boolean }) {
  const { picks } = useStore()
  const part = (id: string) => {
    const suggested = id === ME ? vote.suggested : picks[id] ?? []
    if (suggested.includes(t.id)) return 'Suggested'
    const ballot = vote.ballots?.[id]
    if (ballot === t.id) return 'Voted for it'
    return ballot ? `Voted for ${byId(ballot)?.title}` : ''
  }
  return <Ticket t={t} group={groupName} decided={vote.decided} fresh={fresh} people={[ME, ...friends.map((f) => f.id)].map((id) => ({ id, part: part(id) }))} />
}
