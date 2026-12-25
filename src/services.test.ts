import { expect, test } from 'vitest'
import { oncePerService, plainName } from './services'

const named = (...names: string[]) => oncePerService(names.map((name, i) => ({ name, logo: `/${i}.jpg`, countries: [`C${i}`] }))).map((x) => x.name).sort()

test('names from the live site come down to the service people know', () => {
  expect(named('Paramount Plus', 'Paramount Plus Apple TV channel', 'Paramount Plus Basic with Ads', 'Paramount Plus Essential', 'Paramount Plus Premium', 'Paramount+ Amazon Channel', 'Paramount+ Roku Premium Channel')).toEqual(['Paramount+'])
  expect(named('Amazon Prime Video', 'Amazon Prime Video with Ads', 'Amazon Prime Video')).toEqual(['Amazon Prime Video'])
  expect(named('Netflix', 'Netflix Standard with Ads')).toEqual(['Netflix'])
  expect(named('MGM Plus', 'MGM+ Amazon Channel', 'MGM Plus Roku Premium Channel')).toEqual(['MGM+'])
  expect(named('Magenta TV', 'MagentaTV', 'SkyShowtime', 'Sky Showtime Amazon Channel')).toHaveLength(2)
})

test('different services stay apart', () => {
  const apart = ['Apple TV', 'Apple TV Store', 'Amazon Video', 'Amazon Prime Video', 'HBO Max', 'HBO Max on U-Next', 'Movistar Plus+', 'MovistarTV', 'Now TV', 'Now TV Cinema', 'Sky', 'Sky Go', 'YouTube', 'YouTube Premium', 'Canal VOD', 'CANAL+']
  expect(named(...apart)).toEqual([...apart].sort())
})

test('the countries, shops and the best logo are kept', () => {
  expect(oncePerService([
    { name: 'Tubi', logo: null, countries: ['US'] },
    { name: 'MGM+ Amazon Channel', logo: '/shop.jpg', countries: ['DE', 'US'] },
    { name: 'MGM Plus Apple TV Channel', logo: '/shop2.jpg', countries: ['DE', 'FR'] },
    { name: 'MGM+', logo: '/own.jpg', countries: ['US', 'GB'] },
  ])).toEqual([
    { name: 'MGM+', logo: '/own.jpg', countries: ['DE', 'US', 'FR', 'GB'], through: ['Amazon', 'Apple TV'] },
    { name: 'Tubi', logo: null, countries: ['US'], through: [] },
  ])
  expect(plainName('Starz Amazon Channel')).toEqual({ name: 'Starz', shop: 'Amazon' })
})
