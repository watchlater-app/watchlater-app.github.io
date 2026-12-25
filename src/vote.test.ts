import { expect, test } from 'vitest'
import { afterCuts, candidates, countVotes, pickWinner } from './vote'

test('a title suggested twice appears once', () => {
  expect(candidates({ a: ['x', 'y'], b: ['y', 'z'] })).toEqual(['x', 'y', 'z'])
})

test('only the first two suggestions of a member count', () => {
  expect(candidates({ a: ['x', 'y', 'z'] })).toEqual(['x', 'y'])
})

test('cuts remove titles but always leave two', () => {
  expect(afterCuts(['x', 'y', 'z', 'w'], { a: 'x', b: 'y' })).toEqual(['z', 'w'])
  expect(afterCuts(['x', 'y', 'z'], { a: 'x', b: 'y', c: 'z' })).toEqual(['y', 'z'])
})

test('two members cutting the same title cost only one title', () => {
  expect(afterCuts(['x', 'y', 'z', 'w'], { a: 'x', b: 'x' })).toEqual(['y', 'z', 'w'])
})

test('a vote for a title that was cut is ignored', () => {
  expect(countVotes(['y', 'z'], { a: 'x', b: 'y' })).toEqual({ y: 1, z: 0 })
})

test('most votes wins', () => {
  expect(pickWinner(['x', 'y'], { a: 'y', b: 'y', c: 'x' })).toMatchObject({ id: 'y', tied: false })
})

test('a tie is settled by chance between the leaders only', () => {
  const votes = { a: 'x', b: 'y' }
  expect(pickWinner(['x', 'y', 'z'], votes, () => 0)).toMatchObject({ id: 'x', tied: true })
  expect(pickWinner(['x', 'y', 'z'], votes, () => 0.99)).toMatchObject({ id: 'y', tied: true })
})

test('nothing to vote on gives no winner', () => {
  expect(pickWinner([], {})).toBeNull()
})
