import { expect, test } from 'vitest'
import { countries, countryName, guessCountry } from './countries'

test('the clock decides before the language', () => {
  expect(guessCountry('Asia/Tokyo', 'en-US')).toBe('JP')
  expect(guessCountry('Africa/Nairobi', 'en-GB')).toBe('KE')
  expect(guessCountry('America/New_York', 'pt-BR')).toBe('BR')
  expect(guessCountry('Etc/UTC', 'sw')).toBe('US')
})

test('every country has a real name', () => {
  expect(countryName('JP')).toBe('Japan')
  expect(countries.filter((c) => c.name === c.code)).toEqual([])
})
