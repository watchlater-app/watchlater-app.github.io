import type { Title } from './data'
import type { Item, List } from './list'

/** The same limits as the database, so one odd title can't stop the rest from being put back. */
const ID = /^(movie|tv)-[0-9]{1,9}$/
const PICTURE = /^\/[A-Za-z0-9_-]+\.[a-z]+$/
const picture = (x: unknown) => (typeof x === 'string' && PICTURE.test(x) ? x : null)
const number = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : undefined)

function clean(raw: any): Item | undefined {
  const t = raw?.title
  if (!t || typeof t.id !== 'string' || !ID.test(t.id) || typeof t.title !== 'string' || !['Movie', 'Series'].includes(t.kind)) return
  if (raw.status !== 'pending' && raw.status !== 'watched') return
  const title = {
    id: t.id, kind: t.kind, title: t.title.slice(0, 300),
    ...Object.fromEntries((['year', 'minutes', 'seasons'] as const).flatMap((k) => (number(t[k]) === undefined ? [] : [[k, number(t[k])]]))),
    genres: Array.isArray(t.genres) ? t.genres.filter((g: unknown) => typeof g === 'string').slice(0, 5).map((g: string) => g.slice(0, 40)) : [],
    overview: typeof t.overview === 'string' ? t.overview.slice(0, 700) : '',
    poster: picture(t.poster), scene: picture(t.scene),
  } as Title
  const rating = Number.isInteger(raw.rating) && raw.rating >= 1 && raw.rating <= 5 ? raw.rating as number : undefined
  return { title, status: raw.status, rating }
}

/** Newest first, like the list itself. */
export function writeCopy(items: List, now = new Date()) {
  const list = Object.values(items).map(({ title: { art: _a, colors: _c, ink: _i, ...title }, status, rating }) => ({ title, status, rating }))
  return { name: `watchlater-list-${now.toISOString().slice(0, 10)}.json`, text: JSON.stringify({ app: 'WatchLater', saved: now.toISOString(), list }, null, 1) }
}

/** The titles in a saved copy, or nothing if this isn't one. */
export function readCopy(text: string): Item[] | undefined {
  try {
    const file = JSON.parse(text)
    if (file?.app !== 'WatchLater' || !Array.isArray(file.list)) return
    const found = new Map<string, Item>()
    for (const raw of file.list.slice(0, 5000)) {
      const item = clean(raw)
      if (item && !found.has(item.title.id)) found.set(item.title.id, item)
    }
    return [...found.values()]
  } catch {
    return
  }
}
