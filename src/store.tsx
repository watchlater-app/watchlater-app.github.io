import { friends, ME, picksFor } from './data'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Status = 'pending' | 'watched'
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

interface Saved {
  status: Record<string, Status>
  ratings: Record<string, number>
  /** Titles this person put on the shared list. */
  shared: string[]
  /** Which set of suggestions the sample friends are on. */
  round: number
  vote: VoteState
  theme: 'system' | 'light' | 'dark'
  solid: boolean
}

const KEY = 'watchlater-preview-2'
export const newVote: VoteState = { step: 'suggest', suggested: [] }

const start: Saved = {
  status: { interstellar: 'watched', whiplash: 'watched', arrival: 'pending', dune: 'pending', severance: 'pending' },
  ratings: { interstellar: 5, whiplash: 4 },
  shared: ['arrival'],
  round: -1,
  vote: newVote,
  theme: 'system',
  solid: false,
}

function load(): Saved {
  try {
    const s: Saved = { ...start, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
    // New movies on the table every visit, but never in the middle of a vote.
    return s.vote.step === 'suggest' && !s.vote.suggested.length ? { ...s, round: s.round + 1 } : s
  } catch {
    return { ...start, round: 0 }
  }
}

function useStoreValue() {
  const [s, set] = useState<Saved>(load)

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
  }, [s])

  return useMemo(() => {
    const patch = (p: Partial<Saved>) => set((old) => ({ ...old, ...p }))
    const picks = picksFor(s.round)
    const theirs = friends.flatMap((f) => picks[f.id]!.map((id) => ({ id, by: f.id })))
    const all = [...theirs, ...s.shared.map((id) => ({ id, by: ME }))]
    return {
      ...s,
      /** What each friend suggests for tonight. */
      picks,
      /** The shared list: every title once, with whoever brought it first. */
      group: all.filter((g, i) => all.findIndex((x) => x.id === g.id) === i),
      setStatus: (id: string, status: Status | null) =>
        set((old) => {
          const next = { ...old.status }
          if (status) next[id] = status
          else delete next[id]
          return { ...old, status: next }
        }),
      rate: (id: string, stars: number) =>
        set((old) => ({ ...old, ratings: { ...old.ratings, [id]: stars }, status: { ...old.status, [id]: 'watched' } })),
      toggleGroup: (id: string) =>
        set((old) => ({
          ...old,
          shared: old.shared.includes(id) ? old.shared.filter((x) => x !== id) : [...old.shared, id],
        })),
      setVote: (v: Partial<VoteState>) => set((old) => ({ ...old, vote: { ...old.vote, ...v } })),
      resetVote: () => patch({ vote: newVote, round: s.round + 1 }),
      setTheme: (theme: Saved['theme']) => patch({ theme }),
      setSolid: (solid: boolean) => patch({ solid }),
    }
  }, [s])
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
