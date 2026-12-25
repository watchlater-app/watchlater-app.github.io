import { expect, test } from 'vitest'
import { byId, picksFor, remember, type Title } from './data'
import { candidates } from './vote'

const made = (n: number): Title[] => Array.from({ length: n }, (_, i) => ({ id: `movie-${i}`, title: `${i}`, kind: 'Movie', genres: [], overview: '', poster: null, scene: null }))

test('it also works with any number of real titles from ten up', () => {
  for (const size of [10, 11, 13, 27, 40]) {
    for (let round = 0; round < 50; round++) {
      const now = candidates(picksFor(round, made(size)))
      expect(now).toHaveLength(5)
      expect(candidates(picksFor(round + 1, made(size))).filter((id) => now.includes(id))).toEqual([])
    }
  }
})

test('a search result does not wipe out the length we already know', () => {
  const [t] = made(1) as [Title]
  remember([{ ...t, minutes: 90 }])
  remember([t])
  expect(byId('movie-0')?.minutes).toBe(90)
})

test('the table has five movies and none repeat from the round before', () => {
  for (let round = 0; round < 24; round++) {
    const now = candidates(picksFor(round))
    expect(now).toHaveLength(5)
    expect(candidates(picksFor(round + 1)).filter((id) => now.includes(id))).toEqual([])
  }
})
