import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { remember, type Title } from './data'
import { readLast, saveLast } from './last'
import { supabase } from './supabase'

export type Status = 'pending' | 'watched'
export interface Item { title: Title; status: Status; rating?: number }
export type List = Record<string, Item>

/** The list saved to someone's account. Changes show at once and are undone if they can't be saved. */
export function useAccountList(id: string | undefined) {
  const [state, setState] = useState<{ owner: string; items: List }>()
  const [trouble, setTrouble] = useState('')
  const owner = useRef(id)
  owner.current = id
  // One at a time, so a quick second press can't be overtaken by the first.
  const queue = useRef(Promise.resolve())
  const made = useRef(0)
  /** What the database has, and the newest change of each title. */
  const sure = useRef<List>({})
  const newest = useRef<Record<string, number>>({})

  const load = useCallback(async (quiet = false) => {
    if (!id) return
    // Changes on their way are saved first, or the older list would undo them on the screen.
    await queue.current
    const changes = made.current
    // The database sends at most 1,000 at a time.
    const data: { title: Title; status: Status; rating: number | null }[] = []
    for (let more = true; more;) {
      const part = await supabase.from('list_items').select('title, status, rating').order('changed_at', { ascending: false }).order('title_id').range(data.length, data.length + 999)
      if (owner.current !== id) return
      if (part.error) return quiet ? undefined : setTrouble("Couldn't load your list.")
      data.push(...part.data)
      more = part.data.length === 1000
    }
    if (made.current !== changes) return load(quiet)
    const items: List = {}
    for (const row of data) items[row.title.id] = { title: row.title, status: row.status, rating: row.rating ?? undefined }
    sure.current = items
    remember(data.map((row) => row.title))
    setState({ owner: id, items })
    setTrouble('')
  }, [id])

  useEffect(() => { load() }, [load])

  // An app can stay open for days, while its owner changes the list on another device.
  useEffect(() => {
    let last = Date.now()
    const look = () => { if (document.hidden || Date.now() - last < 5 * 60_000) return; last = Date.now(); load(true) }
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [load])

  // A failed change is already undone, so its message can go by itself. A list that didn't load keeps its message.
  const loaded = state?.owner === id
  useEffect(() => {
    if (!trouble || !loaded) return
    const timer = setTimeout(() => setTrouble(''), 7000)
    return () => clearTimeout(timer)
  }, [trouble, loaded])

  // Until the newest list arrives, last time's list stands in.
  const last = useMemo(() => {
    const list = id ? readLast('list', id) : undefined
    if (list) remember(Object.values(list).map((x) => x.title))
    return list
  }, [id])
  useEffect(() => { if (id && state?.owner === id) saveLast('list', id, state.items) }, [id, state])

  const items = id ? (state?.owner === id ? state.items : last ?? {}) : {}

  function put(titleId: string, next: Item | null) {
    if (!id) return
    const change = newest.current[titleId] = ++made.current
    const show = (item: Item | null | undefined) => setState((old) => {
      if (old?.owner !== id) return old
      const { [titleId]: _, ...rest } = old.items
      // New ones and ones that were just watched come first.
      return { owner: id, items: item ? (_?.status === item.status ? { ...old.items, [titleId]: item } : { [titleId]: item, ...rest }) : rest }
    })
    show(next)
    queue.current = queue.current.then(async () => {
      const table = supabase.from('list_items')
      const { error } = next
        ? await table.upsert({ title_id: titleId, title: next.title, status: next.status, rating: next.rating ?? null })
        : await table.delete().eq('title_id', titleId)
      if (owner.current !== id) return
      setTrouble(error ? "That wasn't saved. Check your internet, then try again." : '')
      if (!error) sure.current = { ...sure.current, [titleId]: next! }
      // A newer change of the same title decides for itself.
      else if (newest.current[titleId] === change) show(sure.current[titleId])
    })
  }

  /** Puts back many at once. What is on the list already stays as it is. Returns how many were added, or nothing if it failed. */
  async function putMany(all: Item[]): Promise<number | undefined> {
    if (!id) return
    await queue.current
    const fresh = all.filter((x) => !sure.current[x.title.id])
    // Oldest first, so the newest end up on top again.
    const parts: Item[][] = []
    for (let i = 0; i < fresh.length; i += 200) parts.unshift(fresh.slice(i, i + 200))
    for (const part of parts) {
      const { error } = await supabase.from('list_items').upsert(part.map((x) => ({ title_id: x.title.id, title: x.title, status: x.status, rating: x.rating ?? null })), { onConflict: 'user_id,title_id', ignoreDuplicates: true })
      if (error) { await load(); return }
    }
    await load()
    return fresh.length
  }

  const reload = useCallback(() => load(), [load])
  const loading = !!id && state?.owner !== id
  /** While loading nothing can be changed. Blank means there isn't even an older list to show. */
  return { items, loading, blank: loading && !last, trouble: id ? trouble : '', reload, put, putMany }
}
