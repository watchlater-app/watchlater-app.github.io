import type { CSSProperties } from 'react'
import type { Title } from './data'
import { People, Poster } from './ui'

// Small, fixed tilts: posters look put down by hand but never move between visits.
const tilts = [-5, 2, 5, 4, -3, 3, -4, 5]

interface Props {
  items: Title[]
  chosen: string[]
  by: (id: string) => string[]
  onPick: (t: Title) => void
  label: string
  locked?: (id: string) => boolean
  className?: string
}

/** Posters lying on the table. Used on Home and in every step of the vote. */
export function Table({ items, chosen, by, onPick, label, locked, className = '' }: Props) {
  const size = items.length < 3 ? 'big' : items.length < 4 ? 'mid' : ''
  return (
    <div className={`table ${size} ${className}`} role="group" aria-label={label}>
      {items.map((t, i) => (
        <button
          key={t.id}
          data-card={t.id}
          className="card"
          style={{ '--tilt': `${tilts[i % tilts.length]}deg`, '--i': i } as CSSProperties}
          aria-pressed={chosen.includes(t.id)}
          aria-label={t.title}
          disabled={locked?.(t.id)}
          onClick={() => onPick(t)}
        >
          <Poster t={t} bare><People ids={by(t.id)} /></Poster>
        </button>
      ))}
    </div>
  )
}
