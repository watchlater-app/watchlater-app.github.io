import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from './auth'
import { oldNames, remember, titles, type Title } from './data'
import { useAccountList, type Item, type List, type Status } from './list'
import { popularTitles } from './tmdb'

/** What stays in this browser: the look, the movies on Home, and the list of someone without an account. */
interface Saved {
  list: List
  /** Goes up on every visit, so Home shows other movies. */
  round: number
  /** Popular movies for Home. The samples stand in until someone logs in. */
  pool?: Title[]
  /** Newer popular titles, waiting for the next visit. */
  fresh?: Title[]
  theme: 'system' | 'light' | 'dark'
  solid: boolean
  /** The services they pay for. */
  services: string[]
  /** How big the words are: 1 is normal. */
  text: number
  /** Less movement than the device asks for. */
  calm: boolean
  hidePlots: boolean
}

const KEY = 'watchlater-preview-3'

export const BIGGEST = 1.5
/** Also reads the sizes that used to be three buttons. */
export function textSize(saved: unknown): number {
  const size = { normal: 1, large: 1.15, largest: 1.3 }[String(saved)] ?? Number(saved)
  return Number.isFinite(size) ? Math.min(BIGGEST, Math.max(1, size)) : 1
}

const start: Saved = {
  list: {},
  round: -1,
  theme: 'system',
  solid: false,
  services: [],
  text: 1,
  calm: false,
  hidePlots: false,
}

/** Lists from before the samples had their real numbers. */
export function renamed(list: List): List {
  return Object.fromEntries(Object.entries(list).flatMap(([id, item]) => {
    const now = oldNames[id] ?? id
    const title = titles.find((t) => t.id === now) ?? item.title
    return [[now, { ...item, title }]]
  }))
}

/** Other movies on Home. */
const nextVisit = (s: Saved): Saved => ({ ...s, round: s.round + 1, pool: s.fresh ?? s.pool, fresh: undefined })

function load(): Saved {
  try {
    const s: Saved = { ...start, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
    s.text = textSize(s.text)
    s.list = renamed(s.list)
    remember([...(s.pool ?? []), ...(s.fresh ?? [])])
    return nextVisit(s)
  } catch {
    return nextVisit(start)
  }
}

function useStoreValue() {
  const { ready, id } = useAuth()
  const [s, set] = useState<Saved>(load)
  const account = useAccountList(id)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(s))
    } catch {
      // Private browsing can refuse storage; the app still works until it is closed.
    }
    const root = document.documentElement
    if (s.theme === 'system') delete root.dataset.theme
    else root.dataset.theme = s.theme
    root.dataset.glass = s.solid ? 'off' : 'on'
    root.style.setProperty('--type', String(s.text))
    root.dataset.calm = s.calm ? 'on' : 'off'
  }, [s])

  // Logged in, Home fills with this week's popular titles. Logged out, it goes back to the samples.
  useEffect(() => {
    if (!ready) return
    if (!id) {
      set((old) => (old.pool ? { ...old, pool: undefined, fresh: undefined } : old))
      return
    }
    let current = true
    popularTitles().then((all) => {
      const good = all.filter((t) => t.poster && t.scene)
      if (!current || good.length < 10) return
      set((old) => (old.pool ? { ...old, fresh: good } : { ...old, pool: good }))
    }).catch(() => { /* Home keeps the movies it has. */ })
    return () => { current = false }
  }, [ready, id])

  // A list made before logging in moves into the account. What the account already has stays as it is.
  useEffect(() => {
    if (!id || account.loading || !Object.keys(s.list).length) return
    for (const [titleId, item] of Object.entries(s.list).reverse()) {
      const { art: _a, colors: _c, ink: _i, ...title } = item.title
      if (!account.items[titleId]) account.put(titleId, { ...item, title })
    }
    set((old) => ({ ...old, list: {} }))
  }, [id, account, s.list])

  return useMemo(() => {
    const patch = (p: Partial<Saved>) => set((old) => ({ ...old, ...p }))
    const items = id ? account.items : s.list
    const titlesWith = (status: Status) => Object.values(items).filter((x) => x.status === status).map((x) => x.title)

    function put(t: Title, next: Item | null) {
      if (id) return account.put(t.id, next)
      set((old) => {
        const { [t.id]: before, ...rest } = old.list
        return { ...old, list: !next ? rest : before?.status === next.status ? { ...old.list, [t.id]: next } : { [t.id]: next, ...rest } }
      })
    }

    return {
      ...s,
      items,
      pending: titlesWith('pending'),
      watched: titlesWith('watched'),
      loading: account.loading,
      blank: account.blank,
      trouble: account.trouble,
      reload: account.reload,
      putBack: account.putMany,
      setStatus: (t: Title, status: Status | null) => put(t, status && { ...items[t.id], title: t, status }),
      /** Zero takes the stars away. */
      rate: (t: Title, rating: number) => put(t, { title: t, status: rating ? 'watched' : items[t.id]?.status ?? 'watched', rating: rating || undefined }),
      /** Keeps the status and stars, with newer facts about the title. */
      refresh: (t: Title) => { if (items[t.id]) put(t, { ...items[t.id]!, title: t }) },
      setTheme: (theme: Saved['theme']) => patch({ theme }),
      setSolid: (solid: boolean) => patch({ solid }),
      setLook: (look: Partial<Pick<Saved, 'text' | 'calm' | 'hidePlots' | 'services'>>) => patch(look),
    }
  }, [s, id, account])
}

const Store = createContext<ReturnType<typeof useStoreValue> | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  return <Store.Provider value={useStoreValue()}>{children}</Store.Provider>
}

export function useStore() {
  const s = useContext(Store)
  if (!s) throw new Error('useStore needs StoreProvider')
  return s
}
