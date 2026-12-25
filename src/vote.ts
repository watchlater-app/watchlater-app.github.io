// The rules of tonight's vote. Pure functions, so the server can use the same ones later.

export const MAX_NOMINATIONS = 2
const KEEP_AT_LEAST = 2

export type ByMember<T> = Record<string, T>

/** Every nominated title once, in the order it was first suggested. */
export function candidates(nominations: ByMember<string[]>): string[] {
  return [...new Set(Object.values(nominations).flatMap((ids) => ids.slice(0, MAX_NOMINATIONS)))]
}

/** Each member crosses out one title. Cuts stop when only two are left, so there is always a vote. */
export function afterCuts(titles: string[], cuts: ByMember<string>): string[] {
  let left = titles
  for (const id of Object.values(cuts)) {
    if (left.length <= KEEP_AT_LEAST) break
    left = left.filter((t) => t !== id)
  }
  return left
}

export function countVotes(titles: string[], ballots: ByMember<string>): Record<string, number> {
  const counts = Object.fromEntries(titles.map((t) => [t, 0]))
  for (const id of Object.values(ballots)) if (id in counts) counts[id]!++
  return counts
}

/** The title with most votes. A tie is settled at random. */
export function pickWinner(titles: string[], ballots: ByMember<string>, random: () => number = Math.random) {
  if (titles.length === 0) return null
  const counts = countVotes(titles, ballots)
  const top = Math.max(...Object.values(counts))
  const leaders = titles.filter((t) => counts[t] === top)
  return { id: leaders[Math.floor(random() * leaders.length)]!, tied: leaders.length > 1, counts }
}
