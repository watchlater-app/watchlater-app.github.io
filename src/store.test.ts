import { expect, test, vi } from 'vitest'
vi.mock('./supabase', () => ({ supabase: {} }))
import { look, titles, type Title } from './data'
import { renamed } from './store'

test('an old list of samples gets the real numbers and keeps its stars and order', () => {
  const t = (id: string) => ({ id, title: 'Old' }) as Title
  const list = renamed({ dune: { title: t('dune'), status: 'watched', rating: 4 }, 'movie-1': { title: t('movie-1'), status: 'pending' } })
  expect(Object.keys(list)).toEqual(['movie-438631', 'movie-1'])
  expect(list['movie-438631']).toMatchObject({ status: 'watched', rating: 4, title: { id: 'movie-438631', title: 'Dune' } })
})

test('a made-up title from a friend cannot break the drawing', () => {
  const odd = { id: 'movie-1', art: 'sun' } as Title
  expect(look(odd).colors).toHaveLength(3)
  expect(titles.every((x) => /^(movie|tv)-\d+$/.test(x.id))).toBe(true)
})
