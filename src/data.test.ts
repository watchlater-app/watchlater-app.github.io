import { expect, test } from 'vitest'
import { byId, remember, type Title } from './data'

test('a search result does not wipe out the length we already know', () => {
  const t: Title = { id: 'movie-0', title: '0', kind: 'Movie', genres: [], overview: '', poster: null, scene: null }
  remember([{ ...t, minutes: 90 }])
  remember([t])
  expect(byId('movie-0')?.minutes).toBe(90)
})
