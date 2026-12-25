import type { CSSProperties } from 'react'
import type { Title } from './data'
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
