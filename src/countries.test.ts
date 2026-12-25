import { expect, test } from 'vitest'
import { countryName, countryTag, guessCountry } from './countries'

test('the clock decides before the language', () => {
  expect(guessCountry('Asia/Tokyo', 'en-US')).toBe('JP')
  expect(guessCountry('Africa/Nairobi', 'en-GB')).toBe('KE')
  expect(guessCountry('America/New_York', 'pt-BR')).toBe('BR')
  expect(guessCountry('Etc/UTC', 'sw')).toBe('')
})

test('the tag names the country around here, and counts the rest', () => {
  expect(countryTag(['KE'], 'JP')).toBe('KE')
  expect(countryTag(['KE', 'JP'], 'JP')).toBe('JP KE')
  expect(countryTag(['KE', 'US', 'JP'], 'JP')).toBe('JP +2')
  expect(countryTag(['KE', 'US', 'FR'], 'JP')).toBe('3 countries')
  expect(countryName('JP')).toBe('Japan')
})
