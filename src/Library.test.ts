import { expect, test, vi } from 'vitest'
vi.mock('./supabase', () => ({ supabase: {} }))
import type { Title } from './data'
import { arrange } from './Library'

const t = (title: string, kind = 'Movie') => ({ id: title, title, kind }) as Title
const all = [t('Rocky 10'), t('Amélie'), t('Dark', 'Series'), t('Rocky 2')]
const names = (x: Title[]) => x.map((y) => y.title)

test('a big collection can be searched, filtered and ordered', () => {
  expect(names(arrange(all, {}))).toEqual(['Rocky 10', 'Amélie', 'Dark', 'Rocky 2'])
  expect(names(arrange(all, { words: ' amelie ' }))).toEqual(['Amélie'])
  expect(names(arrange(all, { kind: 'Series' }))).toEqual(['Dark'])
  expect(names(arrange(all, { sort: 'title' }))).toEqual(['Amélie', 'Dark', 'Rocky 2', 'Rocky 10'])
  expect(names(arrange(all, { sort: 'stars', stars: (x) => (x.title === 'Dark' ? 5 : 0) }))[0]).toBe('Dark')
  expect(all[0]!.title).toBe('Rocky 10')
})
