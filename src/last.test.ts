import { beforeEach, expect, test, vi } from 'vitest'
import type { List } from './list'
import { forgetLast, MOST, readLast, saveLast } from './last'

const kept = new Map<string, string>()
beforeEach(() => {
  kept.clear()
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) })
})

const listOf = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`movie-${i}`, { title: { id: `movie-${i}` }, status: 'pending' }])) as unknown as List

test('a list comes back only to the person it belongs to', () => {
  saveLast('list', 'faith', listOf(2))
  expect(Object.keys(readLast('list', 'faith')!)).toEqual(['movie-0', 'movie-1'])
  expect(readLast('list', 'ayman')).toBeUndefined()
})

test('logging out leaves nothing behind', () => {
  saveLast('list', 'faith', listOf(1))
  saveLast('groups', 'faith', { groups: [] })
  forgetLast()
  expect(kept.size).toBe(0)
})

test('a very long list is not kept, and neither is its older copy', () => {
  saveLast('list', 'faith', listOf(1))
  saveLast('list', 'faith', listOf(MOST + 1))
  expect(readLast('list', 'faith')).toBeUndefined()
})

test('a damaged copy counts as nothing', () => {
  kept.set('watchlater-last-1-list', '{oops')
  expect(readLast('list', 'faith')).toBeUndefined()
})
