import { expect, test } from 'vitest'
import { readCopy, writeCopy } from './copy'
import type { List } from './list'

const film = (id: string, more = {}) => ({ id, kind: 'Movie', title: 'Film', genres: ['Drama'], overview: 'x', poster: '/a.jpg', scene: null, year: 2020, ...more })
const file = (list: unknown[]) => JSON.stringify({ app: 'WatchLater', list })

test('a saved copy comes back the same', () => {
  const items = { 'movie-1': { title: film('movie-1'), status: 'watched', rating: 5 }, 'tv-2': { title: film('tv-2', { kind: 'Series' }), status: 'pending', rating: undefined } } as unknown as List
  const { name, text } = writeCopy(items, new Date('2026-12-26T10:00:00Z'))
  expect(name).toBe('watchlater-list-2026-12-26.json')
  expect(readCopy(text)).toEqual(Object.values(items))
})

test('another file is not a copy', () => {
  for (const x of ['', 'x', 'null', '[]', '{}', '{"app":"WatchLater"}', '{"app":"Other","list":[]}']) expect(readCopy(x)).toBeUndefined()
})

test('odd titles are left out or cleaned, and the rest stay', () => {
  const got = readCopy(file([
    null, 5, { title: film('movie-1') }, { title: film('../x'), status: 'pending' }, { title: { ...film('movie-2'), title: 5 }, status: 'pending' },
    { title: film('movie-3', { poster: 'https://evil.example/x.png', evil: 1, genres: [1, 'Drama'], year: 'x', overview: 5 }), status: 'pending', rating: 9 },
    { title: film('movie-3'), status: 'watched' },
  ]))!
  expect(got).toHaveLength(1)
  expect(got[0]).toEqual({ status: 'pending', rating: undefined, title: { id: 'movie-3', kind: 'Movie', title: 'Film', genres: ['Drama'], overview: '', poster: null, scene: null } })
})
