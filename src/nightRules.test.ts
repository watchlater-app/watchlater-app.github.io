import { expect, test } from 'vitest'
import { ME, type Title } from './data'
import type { GroupState, Night, Seat } from './groups'
import { listNames, part, standing } from './nightRules'

const t = (id: string): Title => ({ id, title: id.toUpperCase(), kind: 'Movie', genres: [], overview: '', poster: null, scene: null })
const seat = (id: string, s: Partial<Seat> = {}): Seat => ({ id, name: id, color: 'amber', face: 'cat', away: false, suggested: [], cut: null, voted: false, ballot: null, ...s })
const night = (n: Partial<Night>): Night => ({ id: 'n', step: 'suggest', titles: [], seats: [], winner: null, tied: false, started: '', touched: '', decided: null, undo: false, movedBy: null, ...n })
const club = { people: [ME, 'faith', 'ayman'].map((id) => ({ id, name: id, color: 'amber' })) } as GroupState
const missing = (n: Night) => standing(club, n).missing.map((p) => p.id)

test('one person cannot move the night on alone', () => {
  const s = standing(club, night({ titles: [t('a'), t('b')], seats: [seat(ME, { suggested: ['a', 'b'] })] }))
  expect(s).toMatchObject({ done: true, needs: 'people', canMove: false })
})

test('two people with the same single movie still need another movie', () => {
  expect(standing(club, night({ titles: [t('a')], seats: [seat(ME, { suggested: ['a'] }), seat('faith', { suggested: ['a'] })] })).needs).toBe('movies')
})

test('names who would miss out, but not people who said not tonight', () => {
  const seats = [seat(ME, { suggested: ['a'] }), seat('ayman', { away: true })]
  expect(missing(night({ titles: [t('a')], seats }))).toEqual(['faith'])
})

test('someone without a seat can take part but not move the night on', () => {
  const n = night({ step: 'vote', titles: [t('a'), t('b')], seats: [seat('faith', { voted: true }), seat('ayman', { voted: true })] })
  expect(standing(club, n)).toMatchObject({ done: false, canMove: false })
})

test('crossing out is over when two movies are left, and nobody is missing', () => {
  const n = night({ step: 'cut', titles: [t('a'), t('b'), t('c')], seats: [seat(ME), seat('faith', { cut: 'c' })] })
  expect(standing(club, n)).toMatchObject({ over: true, canMove: true, missing: [] })
})

test('voting needs two votes', () => {
  const seats = [seat(ME, { voted: true, ballot: 'a' }), seat('faith')]
  expect(standing(club, night({ step: 'vote', titles: [t('a'), t('b')], seats })).needs).toBe('votes')
})

test('the ticket only says what people did', () => {
  const n = night({ step: 'done', titles: [t('a'), t('b')], winner: t('a') })
  expect(part(seat('x', { ballot: 'a', suggested: ['a'] }), n)).toBe('Voted for it')
  expect(part(seat('x', { ballot: 'b' }), n)).toBe('Voted for B')
  expect(part(seat('x', { suggested: ['a'] }), n)).toBe('Suggested it')
  expect(part(seat('x', { suggested: ['b'] }), n)).toBe("Didn't vote")
  expect(part(seat('x', { away: true }), n)).toBe('Not tonight')
})

test('names read like a sentence', () => {
  expect([listNames([]), listNames(['A']), listNames(['A', 'B', 'C'])]).toEqual(['', 'A', 'A, B and C'])
})
