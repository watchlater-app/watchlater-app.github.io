import { expect, test } from 'vitest'
import { meant } from './emailTypo'

test('common slips are noticed', () => {
  for (const slip of ['gmial.com', 'gmail.con', 'gamil.com', 'gmail.co', 'gmai.com']) expect(meant(`Robin@${slip}`)).toBe('Robin@gmail.com')
  expect(meant('robin@hotnail.com')).toBe('robin@hotmail.com')
})

test('right and unusual addresses are left alone', () => {
  for (const good of ['a@gmail.com', 'a@ymail.com', 'a@gmx.com', 'a@mail.com', 'a@hotmail.fr', 'a@yahoo.co.uk', 'a@outlook.de', 'a@paust.edu', 'a@example.com', 'a', 'a@', 'a@b@gmial.com', '']) expect(meant(good), good).toBeUndefined()
})
