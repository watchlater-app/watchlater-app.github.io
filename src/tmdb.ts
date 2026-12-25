import { remember, type Title } from './data'
import { oncePerService, type Service } from './services'
import { supabase } from './supabase'

/** Asks our own server function, which asks TMDB. It only answers people who are logged in. */
async function ask<T>(params: Record<string, string>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(`tmdb?${new URLSearchParams(params)}`, { method: 'GET' })
  if (error) throw new Error(error.context?.status === 429 ? 'Too many searches. Wait a minute, then try again.' : "Search didn't answer. Check your internet.")
  return data
}

async function askTitles(params: Record<string, string>) {
  const { titles } = await ask<{ titles: Title[] }>(params)
  remember(titles)
  return titles
}

/** Some of the titles, and what to ask with to get the ones after them. */
export interface Part { titles: Title[]; next: string | null }
export type Order = 'popular' | 'top' | 'new'
export type Kind = 'All' | Title['kind']
/** What a search or a category finds, one part at a time. */
export async function findPart(what: { find: string } | { room: string; order: Order }, kind: Kind, from?: string): Promise<Part> {
  const { titles, next } = await ask<Partial<Part> & { titles: Title[] }>({ ...what, ...(kind !== 'All' && { kind: kind === 'Movie' ? 'movie' : 'tv' }), ...(from && { from }) })
  remember(titles)
  return { titles, next: next ?? null }
}

/** Keeps an answer for this visit, but forgets a failure so it can be tried again. */
const kept = new Map<string, Promise<unknown>>()
function once<T>(key: string, get: () => Promise<T>) {
  if (!kept.has(key)) kept.set(key, get().catch((e) => { kept.delete(key); throw e }))
  return kept.get(key) as Promise<T>
}

export interface More {
  /** Directors of a movie, or the people who created a series. */
  by: string[]
  cast: { name: string; role: string; photo: string | null }[]
  /** YouTube's name for the trailer. */
  trailer: string | null
  /** Out of ten. Missing when too few people have rated it. */
  score: number | null
  /** The first day it came out, or will come out, such as 2026-12-18. */
  released: string | null
}
/** One title in full, with the people in it. */
export const aboutTitle = (id: string) => once(`about ${id}`, async () => {
  const { titles, more } = await ask<{ titles: Title[]; more?: More }>({ id })
  remember(titles)
  return { t: titles[0], more }
})

/** This week's favourites. */
export const popularTitles = () => once('popular', () => askTitles({ popular: '1' }))

export interface Services { link: string | null; free: Service[]; stream: Service[]; rent: Service[]; buy: Service[] }
export const whereToWatch = (id: string) => once(`watch ${id}`, async (): Promise<Services> => {
  const { services: s } = await ask<{ services: Services }>({ watch: id })
  return { link: s.link, free: oncePerService(s.free), stream: oncePerService(s.stream), rent: oncePerService(s.rent), buy: oncePerService(s.buy) }
})
