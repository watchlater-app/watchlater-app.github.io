import { remember, type Title } from './data'
import { supabase } from './supabase'

/** Asks our own server function, which asks TMDB. It only answers people who are logged in. */
async function ask(params: Record<string, string>): Promise<Title[]> {
  const { data, error } = await supabase.functions.invoke(`tmdb?${new URLSearchParams(params)}`, { method: 'GET' })
  if (error) throw error
  remember(data.titles)
  return data.titles
}

export const findTitles = (words: string) => ask({ find: words })
export const fullTitle = async (id: string) => (await ask({ id }))[0]

let popular: Promise<Title[]> | undefined
/** This week's favourites. Asked once per visit, and again only if that failed. */
export function popularTitles() {
  popular ??= ask({ popular: '1' }).catch((e) => { popular = undefined; throw e })
  return popular
}
