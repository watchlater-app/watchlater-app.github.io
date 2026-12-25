import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from './auth'
import { byId, friends, isReal, ME, picksFor, remember, type Title } from './data'
import { useAccountList, type Item, type List, type Status } from './list'
import { popularTitles } from './tmdb'

export interface VoteState {
  step: 'suggest' | 'cut' | 'vote' | 'result'
  suggested: string[]
  cut?: string
  ballot?: string
  winner?: string
  tied?: boolean
  ballots?: Record<string, string>
  /** When the group decided, as a timestamp. */
  decided?: number
}

/** What stays in this browser: the look, the sample club, and the list of someone without an account. */
interface Saved {
  list: List
  /** Titles this person put on the shared list. */
  shared: Title[]
  /** Which set of suggestions the sample friends are on. */
  round: number
  /** The movies the sample friends pick from. Real ones once logged in, the samples before that. */
  pool?: Title[]
  /** Newer popular titles, waiting for the next round. */
  fresh?: Title[]
  vote: VoteState
  theme: 'system' | 'light' | 'dark'
  solid: boolean
  /** The services they pay for. */
  services: string[]
  text: 'normal' | 'large' | 'largest'
  /** Less movement than the phone asks for. */
  calm: boolean
  hidePlots: boolean
}

const KEY = 'watchlater-preview-3'
export const newVote: VoteState = { step: 'suggest', suggested: [] }

const sample = (id: string, status: Status, rating?: number): List => ({ [id]: { title: byId(id)!, status, rating } })
const start: Saved = {
  list: { ...sample('arrival', 'pending'), ...sample('dune', 'pending'), ...sample('severance', 'pending'), ...sample('interstellar', 'watched', 5), ...sample('whiplash', 'watched', 4) },
  shared: [byId('arrival')!],
  round: -1,
  vote: newVote,
  theme: 'system',
  solid: false,
  services: [],
  text: 'normal',
  calm: false,
  hidePlots: false,
}

const untouched = (s: Saved) => s.vote.step === 'suggest' && !s.vote.suggested.length
/** New movies on the table. */
const nextRound = (s: Saved): Saved => ({ ...s, vote: newVote, round: s.round + 1, pool: s.fresh ?? s.pool, fresh: undefined })

function load(): Saved {
  try {
    const s: Saved = { ...start, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
    remember([...(s.pool ?? []), ...(s.fresh ?? []), ...s.shared])
    // Never swap the movies in the middle of a vote.
    return untouched(s) ? nextRound(s) : s
  } catch {
    return nextRound(start)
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
    root.dataset.text = s.text
    root.dataset.calm = s.calm ? 'on' : 'off'
  }, [s])

  // Logged in, the table fills with this week's popular titles. Logged out, it goes back to the samples.
  useEffect(() => {
    if (!ready) return
    if (!id) {
      set((old) => (old.pool && untouched(old) ? { ...old, pool: undefined, fresh: undefined } : old))
      return
    }
    let current = true
    popularTitles().then((all) => {
      const good = all.filter((t) => t.poster && t.scene)
      if (!current || good.length < 10) return
      set((old) => (!old.pool && untouched(old)
        ? { ...old, pool: good, shared: old.shared.filter((t) => isReal(t.id)) }
        : { ...old, fresh: good }))
    }).catch(() => { /* The table keeps the movies it has. */ })
    return () => { current = false }
  }, [ready, id])

  return useMemo(() => {
    const patch = (p: Partial<Saved>) => set((old) => ({ ...old, ...p }))
    const picks = picksFor(s.round, s.pool)
    const theirs = friends.flatMap((f) => picks[f.id]!.map((titleId) => ({ id: titleId, by: f.id })))
    const all = [...theirs, ...s.shared.map((t) => ({ id: t.id, by: ME }))]
    const items = id ? account.items : s.list
    const titlesWith = (status: Status) => Object.values(items).filter((x) => x.status === status).map((x) => x.title)

    function put(t: Title, next: Item | null) {
      if (id) return account.put(t.id, next)
      set((old) => {
        const list = { ...old.list }
        if (next) list[t.id] = next
        else delete list[t.id]
        return { ...old, list }
      })
    }

    return {
      ...s,
      items,
      pending: titlesWith('pending'),
      watched: titlesWith('watched'),
      loading: account.loading,
      trouble: account.trouble,
      reload: account.reload,
      /** What each friend suggests for tonight. */
      picks,
      /** The shared list: every title once, with whoever brought it first. */
      group: all.filter((g, i) => all.findIndex((x) => x.id === g.id) === i),
      setStatus: (t: Title, status: Status | null) => put(t, status && { ...items[t.id], title: t, status }),
      rate: (t: Title, rating: number) => put(t, { title: t, status: 'watched', rating }),
      toggleGroup: (t: Title) =>
        set((old) => ({ ...old, shared: old.shared.some((x) => x.id === t.id) ? old.shared.filter((x) => x.id !== t.id) : [...old.shared, t] })),
      setVote: (v: Partial<VoteState>) => set((old) => ({ ...old, vote: { ...old.vote, ...v } })),
      resetVote: () => set(nextRound),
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
