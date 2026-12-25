// The countries TMDB has streaming information for, most of them at least.
const codes = 'AE AR AT AU BE BG BR CA CH CL CO CZ DE DK EC EE EG ES FI FR GB GH GR HK HR HU ID IE IL IN IS IT JP KE KR LT LV MA MX MY MZ NG NL NO NZ PE PH PK PL PT RO RS RU SA SE SG SI SK TH TN TR TW TZ UG US VE ZA ZM'.split(' ')
const names = new Intl.DisplayNames(['en'], { type: 'region' })

export const countryName = (code: string) => names.of(code) ?? code
export const countries = codes.map((code) => ({ code, name: countryName(code) })).sort((a, b) => a.name.localeCompare(b.name))

// The phone's language says little about where someone is, so the clock is asked first.
const clocks: Record<string, string> = { 'Asia/Tokyo': 'JP', 'Africa/Nairobi': 'KE', 'Africa/Kampala': 'UG', 'Africa/Dar_es_Salaam': 'TZ', 'Africa/Johannesburg': 'ZA', 'Africa/Lagos': 'NG', 'Europe/London': 'GB' }

export function guessCountry(clock = Intl.DateTimeFormat().resolvedOptions().timeZone, language = navigator.language) {
  const region = language.split('-').at(-1)!
  return clocks[clock] ?? (codes.includes(region) ? region : 'US')
}
