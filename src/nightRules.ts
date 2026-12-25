// What a person sees and can do during a real movie night, worked out from what the server says.
import { ME, type Title } from './data'
import type { GroupState, Night, Seat, Step } from './groups'

export function listNames(all: string[]) {
  return all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0] ?? ''
}

export const acted = (step: Step, s: Seat | undefined) =>
  !!s && !s.away && (step === 'suggest' ? s.suggested.length > 0 : step === 'cut' ? !!s.cut : s.voted)

/** Movies nobody has crossed out. */
export function left(n: Night): Title[] {
  const cut = new Set(n.seats.map((s) => s.cut))
  return n.titles.filter((t) => !cut.has(t.id))
}

export function standing(g: GroupState, n: Night) {
  const mine = n.seats.find((s) => s.id === ME)
  const seated = n.seats.filter((s) => !s.away)
  const seatOf = (id: string) => n.seats.find((s) => s.id === id)
  const table = left(n)
  // Nobody has to cross anything out once two movies are left.
  const over = n.step === 'cut' && table.length <= 2
  const done = acted(n.step, mine)
  const missing = over ? [] : g.people.filter((p) => !seatOf(p.id)?.away && !acted(n.step, seatOf(p.id)))
  const needs: 'people' | 'movies' | 'votes' | null = seated.length < 2 ? 'people' : table.length < 2 ? 'movies' : n.step === 'vote' && seated.filter((s) => s.voted).length < 2 ? 'votes' : null
  return { mine, seated, table, over, done, missing, needs, canMove: !!mine && !mine.away && !needs }
}

/** What someone did for the winning movie, for the ticket. Only things that really happened. */
export function part(s: Seat, n: Night) {
  if (s.away) return 'Not tonight'
  if (s.ballot === n.winner?.id) return 'Voted for it'
  if (s.ballot) return `Voted for ${n.titles.find((t) => t.id === s.ballot)?.title}`
  if (n.winner && s.suggested.includes(n.winner.id)) return 'Suggested it'
  return "Didn't vote"
}
