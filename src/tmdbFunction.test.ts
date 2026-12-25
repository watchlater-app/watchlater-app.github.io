import { beforeAll, beforeEach, expect, test, vi } from 'vitest'

// Runs the real server function with a pretend Supabase and TMDB.
let handle: (req: Request) => Promise<Response>
let asked: { url: URL; auth: string | null }[]
let person: object | null
let mayAsk: boolean

const raw = { id: 329865, media_type: 'movie', title: 'Arrival', release_date: '2016-11-10', genre_ids: [18, 878], overview: 'Ships.', poster_path: '/p.jpg', backdrop_path: '/s.jpg' }
const show = { id: 95396, media_type: 'tv', name: 'Severance', first_air_date: '', genre_ids: [10765, 878], overview: null, poster_path: null, backdrop_path: null }

beforeAll(async () => {
  vi.stubGlobal('Deno', {
    env: { get: (k: string) => ({ TMDB_TOKEN: 'secret-token', SUPABASE_URL: 'https://db.test' })[k] },
    serve: (f: typeof handle) => { handle = f },
  })
  vi.stubGlobal('fetch', async (input: URL | string, init: RequestInit) => {
    const url = new URL(input)
    asked.push({ url, auth: new Headers(init.headers).get('authorization') })
    const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status })
    if (url.host === 'db.test') return person ? json(mayAsk) : json({}, 401)
    if (url.pathname.endsWith('/watch/providers')) {
      const [netflix, tubi] = [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/n.jpg' }, { provider_id: 9, provider_name: 'Tubi', logo_path: null }]
      const link = 'https://www.themoviedb.org/movie/1-a/watch'
      return json(url.pathname.includes('/404/') ? {} : { results: { JP: { link: `${link}?locale=JP`, flatrate: [netflix], ads: [tubi], free: [tubi] }, KE: { link: `${link}?locale=KE`, flatrate: [netflix], rent: [netflix] } } })
    }
    if (url.pathname.endsWith('/movie/404')) return json({}, 404)
    if (url.pathname.endsWith('/movie/500')) return json({}, 500)
    if (url.pathname.endsWith('/movie/329865')) return json({ ...raw, genre_ids: undefined, genres: [{ id: 18 }], runtime: 116, vote_average: 7.614, vote_count: 900,
      credits: { crew: [{ name: 'Denis Villeneuve', job: 'Director' }, { name: 'Someone', job: 'Editor' }], cast: Array.from({ length: 14 }, (_, i) => ({ name: `Actor ${i}`, character: i ? undefined : 'Louise', profile_path: i ? null : '/a.jpg' })) },
      videos: { results: [{ site: 'Vimeo', type: 'Trailer', key: 'vimeo123' }, { site: 'YouTube', type: 'Clip', key: 'clip1234' }, { site: 'YouTube', type: 'Trailer', key: 'bad"key<>' }, { site: 'YouTube', type: 'Trailer', key: 'second_1' }, { site: 'YouTube', type: 'Trailer', key: 'offic-al1', official: true }] } })
    if (url.pathname.endsWith('/tv/95396')) return json({ ...show, created_by: [{ name: 'Dan Erickson' }], vote_average: 9, vote_count: 3 })
    if (url.searchParams.get('with_genres') === '18') return json({ results: Array.from({ length: 20 }, (_, i) => ({ ...(url.pathname.endsWith('/tv') ? show : raw), id: Number(url.searchParams.get('page')) * 100 + i, popularity: url.pathname.endsWith('/tv') ? 900 : 1 })) })
    if (url.pathname.endsWith('/discover/tv') && url.searchParams.get('with_genres') === '35') return json({ results: [{ ...show, popularity: 9 }, { ...show, id: 1, name: 'A talk show', genre_ids: [35, 10767], popularity: 99 }] })
    if (url.pathname.includes('/discover/')) return json({ results: [url.pathname.endsWith('/tv') ? { ...show, media_type: undefined, popularity: 9 } : { ...raw, media_type: undefined, popularity: 5 }] })
    return json({ results: [raw, { id: 1, media_type: 'person', name: 'Amy Adams' }, show] })
  })
  const file = '../supabase/functions/tmdb/index.ts'
  await import(/* @vite-ignore */ file)
})
beforeEach(() => { asked = []; person = { id: 'u1' }; mayAsk = true })

const get = (q: string, auth = 'Bearer user') => handle(new Request(`https://f.test/tmdb?${q}`, { headers: auth ? { authorization: auth } : {} }))
const toTmdb = () => asked.filter((a) => a.url.host === 'api.themoviedb.org')

test('nobody reaches TMDB without logging in', async () => {
  expect((await get('find=x', '')).status).toBe(401)
  person = null
  expect((await get('find=x')).status).toBe(401)
  expect(toTmdb()).toHaveLength(0)
})

test('someone who asks too often is told to wait, and TMDB is left alone', async () => {
  mayAsk = false
  expect((await get('find=x')).status).toBe(429)
  expect(toTmdb()).toHaveLength(0)
})

test('where to watch lists each service once per way, with its countries', async () => {
  const { services } = await (await get('watch=movie-1')).json()
  const netflix = { name: 'Netflix', logo: '/n.jpg' }
  expect(services).toEqual({
    link: 'https://www.themoviedb.org/movie/1-a/watch',
    free: [{ name: 'Tubi', logo: null, countries: ['JP'] }],
    stream: [{ ...netflix, countries: ['JP', 'KE'] }],
    rent: [{ ...netflix, countries: ['KE'] }],
    buy: [],
  })
  expect((await (await get('watch=movie-404')).json()).services).toEqual({ link: null, free: [], stream: [], rent: [], buy: [] })
  expect((await get('watch=people-1')).status).toBe(400)
})

test('a category mixes movies and series, the most popular first', async () => {
  const { titles } = await (await get('room=anime')).json()
  expect(titles.map((t: { id: string }) => t.id)).toEqual(['tv-95396', 'movie-329865'])
  expect(toTmdb().every((a) => a.url.searchParams.get('with_keywords') === '210024')).toBe(true)
  for (const wrong of ['nothing', 'constructor', '__proto__']) expect((await get(`room=${wrong}`)).status).toBe(400)
})

test('comedy has no talk shows, and thriller is movies only', async () => {
  const names = async (room: string) => (await (await get(`room=${room}`)).json()).titles.map((t: { title: string }) => t.title)
  expect(await names('comedy')).toEqual(['Severance', 'Arrival'])
  expect(await names('thriller')).toEqual(['Arrival'])
})

test('popular series do not push the movies out of a category', async () => {
  const { titles } = await (await get('room=drama')).json()
  const ids: string[] = titles.map((t: { id: string }) => t.id)
  expect(ids.filter((id) => id.startsWith('movie-'))).toHaveLength(20)
  expect(new Set(ids).size).toBe(40)
})

test('search returns movies and series, never people, and never the token', async () => {
  const text = await (await get('find=arrival%26page%3D9')).text()
  expect(toTmdb()[0]!.url.searchParams.get('query')).toBe('arrival&page=9')
  expect(toTmdb()[0]!.auth).toBe('Bearer secret-token')
  expect(text).not.toContain('secret-token')
  expect(JSON.parse(text).titles).toEqual([
    { id: 'movie-329865', kind: 'Movie', title: 'Arrival', year: 2016, genres: ['Drama', 'Sci-fi'], overview: 'Ships.', poster: '/p.jpg', scene: '/s.jpg' },
    { id: 'tv-95396', kind: 'Series', title: 'Severance', genres: ['Sci-fi'], overview: '', poster: null, scene: null },
  ])
})

test('popular titles come once, even when both pages have them', async () => {
  expect((await (await get('popular')).json()).titles).toHaveLength(2)
})

test('one title comes with its length', async () => {
  expect((await (await get('id=movie-329865')).json()).titles[0]).toMatchObject({ minutes: 116, genres: ['Drama'] })
})

test('one title comes with its people, trailer, score and day', async () => {
  const { more } = await (await get('id=movie-329865')).json()
  expect(more).toMatchObject({ by: ['Denis Villeneuve'], trailer: 'offic-al1', score: 7.6, released: '2016-11-10' })
  expect(more.cast).toHaveLength(10)
  expect(more.cast[0]).toEqual({ name: 'Actor 0', role: 'Louise', photo: '/a.jpg' })
  // A series with almost no ratings, no cast and no day yet.
  expect((await (await get('id=tv-95396')).json()).more).toEqual({ by: ['Dan Erickson'], cast: [], trailer: null, score: null, released: null })
})

test('bad questions and TMDB trouble get a clear answer', async () => {
  expect((await get('id=movie-404')).status).toBe(404)
  expect((await get('id=movie-500')).status).toBe(502)
  expect((await get('id=../account')).status).toBe(400)
  expect((await get('find=%20')).status).toBe(400)
})
