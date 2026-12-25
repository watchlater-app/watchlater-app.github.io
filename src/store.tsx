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
  group: { id: string; by: string }[]
  vote: VoteState
  theme: 'system' | 'light' | 'dark'
  solid: boolean
}

const KEY = 'watchlater-preview'
export const newVote: VoteState = { step: 'suggest', suggested: [] }

const start: Saved = {
  status: { interstellar: 'watched', whiplash: 'watched', arrival: 'pending', dune: 'pending', severance: 'pending' },
  ratings: { interstellar: 5, whiplash: 4 },
  group: [
    { id: 'spirited-away', by: 'amina' },
    { id: 'whiplash', by: 'kenji' },
    { id: 'parasite', by: 'sara' },
    { id: 'budapest', by: 'amina' },
    { id: 'spider-verse', by: 'kenji' },
    { id: 'arrival', by: 'me' },
  ],
  vote: newVote,
  theme: 'system',
  solid: false,
}

function load(): Saved {
  try {
    return { ...start, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return start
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
    return {
      ...s,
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
          group: old.group.some((g) => g.id === id) ? old.group.filter((g) => g.id !== id) : [...old.group, { id, by: 'me' }],
        })),
      setVote: (v: Partial<VoteState>) => set((old) => ({ ...old, vote: { ...old.vote, ...v } })),
      resetVote: () => patch({ vote: newVote }),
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
