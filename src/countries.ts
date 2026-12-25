const names = new Intl.DisplayNames(['en'], { type: 'region' })
export const countryName = (code: string) => names.of(code) ?? code

// The device's language says little about where someone is, so the clock is asked first.
const clocks: Record<string, string> = { 'Asia/Tokyo': 'JP', 'Africa/Nairobi': 'KE', 'Africa/Kampala': 'UG', 'Africa/Dar_es_Salaam': 'TZ', 'Africa/Johannesburg': 'ZA', 'Africa/Lagos': 'NG', 'Europe/London': 'GB' }

/** Only used to put services from around here first, so a wrong guess hides nothing. */
export function guessCountry(clock = Intl.DateTimeFormat().resolvedOptions().timeZone, language = navigator.language) {
  return clocks[clock] ?? new Intl.Locale(language).region ?? ''
}

/** "JP", "JP KE", "JP +13", or "14 countries". The one around here is always named. */
export function countryTag(countries: string[], here: string) {
  if (countries.length < 3) return [...countries].sort((a, b) => Number(b === here) - Number(a === here)).join(' ')
  return countries.includes(here) ? `${here} +${countries.length - 1}` : `${countries.length} countries`
}
