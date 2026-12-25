// Asks TMDB for movies and series, so the TMDB token never reaches the browser. Only for people who are logged in.
//   ?find=arrival   search      ?popular   this week's favourites      ?id=movie-329865   one title in full, with cast and trailer
//   ?room=thriller   what is popular in one category
//   find and room answer in parts: &from=<next> asks for the next one, and &kind=movie or tv leaves the other out
//   room also takes &order=top (best rated) or new (newest that is out)
//   ?watch=movie-329865   where to stream it, in every country (TMDB gets this from JustWatch)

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

/** The people in it, the trailer, the score and the release day. */
// deno-lint-ignore no-explicit-any
function more(raw: any) {
  const crew: { name: string; job: string }[] = raw.credits?.crew ?? []
  const cast: { name: string; character?: string; profile_path: string | null }[] = raw.credits?.cast ?? []
  const videos: { site: string; type: string; key: string; official?: boolean }[] = raw.videos?.results ?? []
  const trailers = videos.filter((v) => v.site === 'YouTube' && v.type === 'Trailer' && /^[\w-]{6,20}$/.test(v.key))
  const by: string[] = raw.created_by ? raw.created_by.map((p: { name: string }) => p.name) : crew.filter((p) => p.job === 'Director').map((p) => p.name)
  return {
    by: by.slice(0, 3),
    cast: cast.slice(0, 10).map((p) => ({ name: p.name, role: p.character ?? '', photo: p.profile_path })),
    trailer: (trailers.find((v) => v.official) ?? trailers[0])?.key ?? null,
    score: raw.vote_count >= 50 ? Math.round(raw.vote_average * 10) / 10 : null,
    released: raw.release_date || raw.first_air_date || null,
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

/** Asks the database if this person may ask now. An API key alone, or an expired login, is not a person. */
async function allowed(req: Request, isSearch: boolean): Promise<'yes' | 'too many' | 'no'> {
  const authorization = req.headers.get('authorization')
  if (!authorization) return 'no'
  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/use_tmdb`, {
    method: 'POST',
    headers: { authorization, apikey: req.headers.get('apikey') ?? '', 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_search: isSearch }),
  })
  if (res.status >= 500) throw new Error(`The database answered ${res.status}`)
  if (!res.ok) return 'no'
  return (await res.json()) === true ? 'yes' : 'too many'
}

// The categories on the Search page. TMDB numbers them differently for movies and series, and has no number for anime, only a keyword.
const ANIME = '210024'
const rooms: Record<string, { movie?: Record<string, string>; tv?: Record<string, string> }> = {
  // TMDB has no thriller for series, only crime and mystery, which is mostly police shows.
  thriller: { movie: { with_genres: '53' } },
  comedy: { movie: { with_genres: '35' }, tv: { with_genres: '35' } },
  horror: { movie: { with_genres: '27' } },
  scifi: { movie: { with_genres: '878' }, tv: { with_genres: '10765' } },
  anime: { movie: { with_genres: '16', with_keywords: ANIME }, tv: { with_genres: '16', with_keywords: ANIME } },
  animation: { movie: { with_genres: '16', without_keywords: ANIME }, tv: { with_genres: '16', without_keywords: ANIME } },
  romance: { movie: { with_genres: '10749' } },
  action: { movie: { with_genres: '28' }, tv: { with_genres: '10759' } },
  drama: { movie: { with_genres: '18' }, tv: { with_genres: '18' } },
  documentary: { movie: { with_genres: '99' }, tv: { with_genres: '99' } },
}

/** TMDB can put the same title on two pages. */
const once = <T extends { id: string }>(titles: T[]) => titles.filter((t, i) => titles.findIndex((x) => x.id === t.id) === i)

/** News, reality and talk shows, which TMDB also calls comedy or drama. */
const SHOWS = [10763, 10764, 10767]

/** TMDB doesn't answer beyond this page. */
const LAST = 500
type Kind = 'movie' | 'tv'
type Order = 'popular' | 'top' | 'new'

/**
 * One part of a category, movies and series mixed. `next` asks for the part after it.
 * Popular titles come in two steps: a has the ones many people rated, b goes on with the rest, down to the ones almost nobody rated.
 */
async function inRoom(name: string, kind: Kind | undefined, order: Order, step: 'a' | 'b', part: number) {
  const wanted = Object.entries(rooms[name]).filter(([type]) => !kind || type === kind)
  const many = name === 'documentary' || name === 'anime' ? 50 : 200
  const rated: Record<string, string> = order === 'new' ? { 'vote_count.gte': '10' } : step === 'a' ? { 'vote_count.gte': `${many}` } : { 'vote_count.gte': '10', 'vote_count.lte': `${many - 1}` }
  // One page of each, so popular series don't push the movies out. Two when there is only one kind.
  const each = wanted.length === 1 ? 2 : 1
  let more = false
  const today = new Date().toISOString().slice(0, 10)
  const lists = await Promise.all(wanted.map(async ([type, params]) => {
    const day = type === 'movie' ? 'primary_release_date' : 'first_air_date'
    const sorted: Record<string, string> = order === 'new' ? { sort_by: `${day}.desc`, [`${day}.lte`]: today } : { sort_by: order === 'top' ? 'vote_average.desc' : 'popularity.desc' }
    const numbers = Array.from({ length: each }, (_, i) => (part - 1) * each + i + 1).filter((n) => n <= LAST)
    const pages = await Promise.all(numbers.map((page) => tmdb(`discover/${type}`, { ...params, ...rated, page: `${page}`, ...sorted, include_adult: 'false' })))
    if (pages.some((p) => Math.min(p?.total_pages ?? 1, LAST) > part * each)) more = true
    return pages.flatMap((p) => p?.results ?? [])
      // deno-lint-ignore no-explicit-any
      .filter((raw: any) => name === 'documentary' || !raw.genre_ids?.some((g: number) => SHOWS.includes(g)))
      // deno-lint-ignore no-explicit-any
      .map((raw: any) => ({ id: `${type}-${raw.id}`, raw, type }))
  }))
  // deno-lint-ignore no-explicit-any
  const rank = ({ raw }: { raw: any }) => (order === 'top' ? raw.vote_average : order === 'new' ? Date.parse(raw.release_date || raw.first_air_date) : raw.popularity) || 0
  const titles = once(lists.flat()).sort((a, b) => rank(b) - rank(a)).map(({ raw, type }) => shape(raw, type))
  return { titles, next: !wanted.length ? null : more ? `${step}${part + 1}` : order === 'popular' && step === 'a' ? 'b1' : null }
}

/** One part of the search results. Names like "It" fill the first page, and people take up places too, so it reads three at a time. */
async function search(query: string, kind: Kind | undefined, part: number) {
  const numbers = [3 * part - 2, 3 * part - 1, 3 * part].filter((n) => n <= LAST)
  const pages = await Promise.all(numbers.map((page) => tmdb(`search/${kind ?? 'multi'}`, { query, include_adult: 'false', page: `${page}` })))
  const results = pages.flatMap((p) => p?.results ?? [])
  const more = pages.some((p) => Math.min(p?.total_pages ?? 1, LAST) > 3 * part)
  return { titles: once(kind ? results.map((r) => shape(r, kind)) : watchable(results)), next: more ? `${part + 1}` : null }
}

interface Provider { provider_id: number; provider_name: string; logo_path: string | null }

/** Every service that has a title, each once per way to watch, with the countries it is in. */
// deno-lint-ignore no-explicit-any
function services(countries: Record<string, any> = {}) {
  const all = Object.entries(countries)
  const list = (...ways: string[]) => {
    const found = new Map<number, { name: string; logo: string | null; countries: string[] }>()
    for (const [country, offers] of all) {
      for (const p of ways.flatMap((way) => (offers[way] ?? []) as Provider[])) {
        const one = found.get(p.provider_id) ?? { name: p.provider_name, logo: p.logo_path, countries: [] }
        if (!one.countries.includes(country)) one.countries.push(country)
        found.set(p.provider_id, one)
      }
    }
    return [...found.values()].sort((a, b) => b.countries.length - a.countries.length).slice(0, 60)
  }
  // TMDB's own page about it, the same for every country apart from the part after the question mark.
  const link = all.find(([, offers]) => offers.link)?.[1].link.split('?')[0] ?? null
  return { link, free: list('free', 'ads'), stream: list('flatrate'), rent: list('rent'), buy: list('buy') }
}

// deno-lint-ignore no-explicit-any
const watchable = (list: any[]) => list.filter((r) => r.media_type === 'movie' || r.media_type === 'tv').map((r) => shape(r, r.media_type))

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  if (req.method !== 'GET') return reply(405, { error: 'Only GET' })
  try {
    const ask = new URL(req.url).searchParams
    const may = await allowed(req, ask.has('find'))
    if (may === 'no') return reply(401, { error: 'Log in first' })
    if (may === 'too many') return reply(429, { error: 'Too many searches' })

    const watch = ask.get('watch')?.match(/^(movie|tv)-(\d{1,9})$/)
    if (watch) {
      const found = await tmdb(`${watch[1]}/${watch[2]}/watch/providers`)
      return reply(200, { services: services(found?.results) })
    }

    const id = ask.get('id')?.match(/^(movie|tv)-(\d{1,9})$/)
    if (id) {
      const found = await tmdb(`${id[1]}/${id[2]}`, { append_to_response: 'credits,videos' })
      return found ? reply(200, { titles: [shape(found, id[1])], more: more(found) }) : reply(404, { error: 'Not found' })
    }
    const from = ask.get('from')?.match(/^([ab]?)([1-9]\d{0,2})$/)
    const kind = ask.get('kind') === 'movie' ? 'movie' : ask.get('kind') === 'tv' ? 'tv' : undefined
    const order = ask.get('order') === 'top' ? 'top' : ask.get('order') === 'new' ? 'new' : 'popular'
    const find = ask.get('find')?.trim().slice(0, 100)
    if (find) {
      return reply(200, await search(find, kind, Number(from?.[2] ?? 1)))
    }
    const room = ask.get('room')
    if (room && Object.hasOwn(rooms, room)) return reply(200, await inRoom(room, kind, order, from?.[1] === 'b' ? 'b' : 'a', Number(from?.[2] ?? 1)))
    if (ask.has('popular')) {
      const pages = await Promise.all(['1', '2'].map((page) => tmdb('trending/all/week', { page })))
      return reply(200, { titles: once(watchable(pages.flatMap((p) => p.results))) })
    }
    return reply(400, { error: 'Ask with find, room, popular, watch or id' })
  } catch (e) {
    console.error(e)
    return reply(502, { error: 'TMDB did not answer' })
  }
})
