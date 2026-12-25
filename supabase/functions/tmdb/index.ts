// Asks TMDB for movies and series, so the TMDB token never reaches the browser. Only for people who are logged in.
//   ?find=arrival   search      ?popular   this week's favourites      ?id=movie-329865   one title in full

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Content-Type': 'application/json',
}
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers })

const genres: Record<number, string> = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime', 99: 'Documentary', 18: 'Drama', 10751: 'Family',
  14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Sci-fi', 10770: 'TV movie',
  53: 'Thriller', 10752: 'War', 37: 'Western', 10759: 'Action', 10762: 'Kids', 10763: 'News', 10764: 'Reality', 10765: 'Sci-fi',
  10766: 'Soap', 10767: 'Talk', 10768: 'War',
}

// deno-lint-ignore no-explicit-any
function shape(raw: any, type: string) {
  const year = Number((raw.release_date || raw.first_air_date || '').slice(0, 4))
  const ids: number[] = raw.genre_ids ?? (raw.genres ?? []).map((g: { id: number }) => g.id)
  return {
    id: `${type}-${raw.id}`,
    kind: type === 'tv' ? 'Series' : 'Movie',
    title: raw.title ?? raw.name ?? 'Untitled',
    ...(year ? { year } : {}),
    ...(raw.runtime ? { minutes: raw.runtime } : {}),
    ...(raw.number_of_seasons ? { seasons: raw.number_of_seasons } : {}),
    genres: [...new Set(ids.map((id) => genres[id]).filter(Boolean))].slice(0, 3),
    overview: (raw.overview ?? '').slice(0, 700),
    poster: raw.poster_path ?? null,
    scene: raw.backdrop_path ?? null,
  }
}

async function tmdb(path: string, params: Record<string, string> = {}) {
  const url = new URL(`https://api.themoviedb.org/3/${path}`)
  for (const [k, v] of Object.entries({ language: 'en-US', ...params })) url.searchParams.set(k, v)
  const res = await fetch(url, { headers: { Authorization: `Bearer ${Deno.env.get('TMDB_TOKEN')}` } })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`TMDB answered ${res.status}`)
  return res.json()
}

/** Asks Supabase who this is. An API key alone, or an expired login, is not a person. */
async function loggedIn(req: Request) {
  const authorization = req.headers.get('authorization')
  if (!authorization) return false
  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, {
    headers: { authorization, apikey: req.headers.get('apikey') ?? '' },
  })
  if (!res.ok) return false
  return !!(await res.json()).id
}

// deno-lint-ignore no-explicit-any
const watchable = (list: any[]) => list.filter((r) => r.media_type === 'movie' || r.media_type === 'tv').map((r) => shape(r, r.media_type))

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  if (req.method !== 'GET') return reply(405, { error: 'Only GET' })
  try {
    if (!(await loggedIn(req))) return reply(401, { error: 'Log in first' })
    const ask = new URL(req.url).searchParams

    const id = ask.get('id')?.match(/^(movie|tv)-(\d{1,9})$/)
    if (id) {
      const found = await tmdb(`${id[1]}/${id[2]}`)
      return found ? reply(200, { titles: [shape(found, id[1])] }) : reply(404, { error: 'Not found' })
    }
    const find = ask.get('find')?.trim().slice(0, 100)
    if (find) {
      const { results } = await tmdb('search/multi', { query: find, include_adult: 'false' })
      return reply(200, { titles: watchable(results) })
    }
    if (ask.has('popular')) {
      const pages = await Promise.all(['1', '2'].map((page) => tmdb('trending/all/week', { page })))
      const titles = watchable(pages.flatMap((p) => p.results))
      return reply(200, { titles: titles.filter((t, i) => titles.findIndex((x) => x.id === t.id) === i) })
    }
    return reply(400, { error: 'Ask with find, popular or id' })
  } catch (e) {
    console.error(e)
    return reply(502, { error: 'TMDB did not answer' })
  }
})
