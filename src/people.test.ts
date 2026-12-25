import { expect, test, vi } from 'vitest'
vi.mock('./supabase', () => ({ supabase: {} }))
import { cards, newsOf, type Tip } from './people'

const tip = (id: string, name: string) => ({ title: { id }, note: '', answer: 'new', who: { id: name, name } }) as unknown as Tip

test('two friends who suggest the same movie share one card', () => {
  const all = cards([tip('movie-1', 'Faith'), tip('tv-2', 'Ayman'), tip('movie-1', 'Ndaba')])
  expect(all.map((x) => [x.title.id, x.tips.map((y) => y.who.name)])).toEqual([['movie-1', ['Faith', 'Ndaba']], ['tv-2', ['Ayman']]])
})

test('news is only what became of your suggestions', () => {
  const sent = [tip('movie-1', 'Faith'), { ...tip('tv-2', 'Ayman'), answer: 'watched' as const }]
  expect(newsOf({ sent }).map((x) => x.key)).toEqual(['watched tv-2 Ayman'])
})
