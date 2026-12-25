import { expect, test } from 'vitest'
import { invitation, readId } from './ids'
import { textSize } from './store'

test('a full friend ID is read however it is typed', () => {
  for (const typed of ['ABCD-2345', 'abcd2345', ' abcd 2345 ']) expect(readId(typed)).toEqual({ kind: 'friend', code: 'ABCD2345' })
  for (const part of ['', 'ABCD-234', 'ABCD-23456', 'abcd.2345']) expect(readId(part)).toBeNull()
})

test('an invitation can be pasted whole', () => {
  const text = invitation('ABCD2345', 'https://example.com/')
  expect(text).toContain('ABCD-2345')
  expect(readId(text)).toEqual({ kind: 'friend', code: 'ABCD2345' })
  expect(readId(text.replace('\n', ' '))).toEqual({ kind: 'friend', code: 'ABCD2345' })
})

test('a group invite works as a link or only its code', () => {
  const code = '0123456789abcdef0123456789abcdef'
  expect(readId(`https://example.com/#/invite/${code}`)).toEqual({ kind: 'group', code })
  expect(readId(code)).toEqual({ kind: 'group', code })
  expect(readId('https://example.com/invite/short')).toBeNull()
})

test('sizes saved by the old buttons still work, and odd ones are safe', () => {
  expect(['normal', 'large', 'largest', 1.25, 9, 0.2, NaN, undefined].map(textSize)).toEqual([1, 1.15, 1.3, 1.25, 1.5, 1, 1, 1])
})
