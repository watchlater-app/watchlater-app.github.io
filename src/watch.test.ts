import { expect, test, vi } from 'vitest'
vi.mock('./supabase', () => ({ supabase: {} }))
import { cinemaTimes, isNew, notStreaming, someNames } from './WhereToWatch'

test('the watch button names two services and counts the rest once', () => {
  expect(someNames(['Netflix'])).toBe('Netflix')
  expect(someNames(['Netflix', 'Tubi', 'Netflix'])).toBe('Netflix and Tubi')
  expect(someNames(['Netflix', 'Tubi', 'Hulu', 'Stan'])).toBe('Netflix, Tubi and 2 more')
})

test('a title nobody streams says only what is known', () => {
  const now = Date.parse('2026-12-26T12:00')
  expect(notStreaming('2027-01-08', true, now)).toBe('Comes out 8 January 2027.')
  expect(notStreaming('2026-12-18', true, now)).toContain('try the cinema')
  expect(notStreaming('2026-12-26', true, now)).toContain('try the cinema')
  expect(notStreaming('2026-12-18', false, now)).toBe('No streaming service has this right now.')
  for (const old of ['1999-01-01', null, undefined, '']) expect(notStreaming(old, true, now)).toBe('No streaming service has this right now.')
})

test('cinema times are only offered while a movie is new', () => {
  const now = Date.parse('2026-12-26T12:00')
  expect(isNew('2026-12-18', true, now)).toBe(true)
  for (const day of ['2027-01-08', '2026-06-01', null, undefined, '']) expect(isNew(day, true, now)).toBe(false)
  expect(isNew('2026-12-18', false, now)).toBe(false)
  expect(cinemaTimes('Fast & Furious')).toBe('https://www.google.com/search?q=Fast%20%26%20Furious%20cinema%20times')
})
