import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth, type Profile } from './auth'
import { ME, remember, type Title } from './data'
import { readLast, saveLast } from './last'
import { supabase } from './supabase'
import { meet } from './ui'

export interface Person extends Profile { id: string }
export interface Seat extends Person { away: boolean; suggested: string[]; cut: string | null; voted: boolean; ballot: string | null }
export type Step = 'suggest' | 'cut' | 'vote' | 'done'
export interface Night {
  id: string
  step: Step
  titles: Title[]
  seats: Seat[]
  winner: Title | null
  tied: boolean
  started: string
  touched: string
  decided: string | null
  /** This person moved the night on a moment ago and can still take it back. */
  undo: boolean
  movedBy: string | null
}
export interface GroupState {
  id: string
  name: string
  owner: string | null
  invite: string
  /** How many movies each person can suggest. */
  most: number
  people: Person[]
  shared: { title: Title; by: string | null }[]
  tonight: Night | null
  past: Night[]
}
export interface GroupCard { id: string; name: string; step: Step | null; people: Person[] }

const problems: Record<string, string> = {
  no_group: "You're not in this group any more.",
  no_invite: 'This invite link no longer works. Ask your friend for a new one.',
  group_full: 'This group is full. Ten people is the most.',
  too_many_groups: 'You are in 20 groups already. Leave one first.',
  owner_only: 'Only the person who owns the group can do that.',
  list_full: 'The shared list is full. Remove something first.',
  too_many: 'That is more movies than each person can suggest.',
  moved_on: 'Someone just moved to the next step.',
  need_two_people: 'You need at least two people first.',
  need_two_movies: 'You need at least two different movies first.',
  need_two_votes: 'You need at least two votes first.',
  already_seated: "You've already taken part tonight.",
  already_cut: "You've already crossed one out.",
  two_left: 'Only two movies are left, and both stay.',
  not_on_table: 'Someone just crossed that one out.',
  not_seated: 'Take part first, then you can move the night on.',
  too_late: "It's too late to undo that.",
}

/** Calls one database function. Throws an error with words that can be shown. */
export async function call<T = void>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw new Error(problems[error.message] ?? "That didn't go through. Check your internet and try again.")
  return data as T
}

/** The rest of the app calls the person using it ME, so their own ID is swapped as it comes in. */
function mine<T>(data: T, id: string): T {
  return JSON.parse(JSON.stringify(data).replaceAll(`"${id}"`, `"${ME}"`))
}

const CURRENT = 'watchlater-group'

/** Makes the names, faces and movies in a group known to the rest of the app. */
function introduce(g: GroupState) {
  const nights = [...g.past, ...(g.tonight ? [g.tonight] : [])]
  meet([...nights.flatMap((n) => n.seats), ...g.people])
  remember([...g.shared.map((s) => s.title), ...nights.flatMap((n) => [...n.titles, ...(n.winner ? [n.winner] : [])])])
}

function useGroupsValue() {
  const { id } = useAuth()
  const [list, setList] = useState<{ owner: string; groups: GroupCard[] }>()
  const [current, setCurrent] = useState(() => localStorage.getItem(CURRENT) ?? '')
  const [group, setGroup] = useState<GroupState>()
  const [failed, setFailed] = useState(false)
  const latest = useRef(0)

  // Until the newest version arrives, what this person saw last time stands in.
  const last = useMemo(() => {
    const saved = id ? readLast('groups', id) : undefined
    saved?.groups.forEach((g) => meet(g.people))
    if (saved?.group) introduce(saved.group)
    return saved
  }, [id])

  const fresh = id && list?.owner === id ? list.groups : undefined
  const groups = fresh ?? last?.groups
  const chosen = groups?.find((g) => g.id === current)?.id ?? groups?.[0]?.id

  const loadList = useCallback(async () => {
    if (!id) return
    try {
      const groups = mine(await call<GroupCard[]>('my_groups'), id)
      groups.forEach((g) => meet(g.people))
      setList({ owner: id, groups })
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [id])

  const loadGroup = useCallback(async () => {
    // An older answer must not replace a newer one.
    const turn = ++latest.current
    if (!id || !chosen) return
    try {
      const g = mine(await call<GroupState>('group_state', { g: chosen }), id)
      if (turn !== latest.current) return
      introduce(g)
      setGroup((old) => (JSON.stringify(old) === JSON.stringify(g) ? old : g))
      setFailed(false)
    } catch {
      if (turn === latest.current) setFailed(true)
    }
  }, [id, chosen])

  useEffect(() => { loadList() }, [loadList])
  useEffect(() => { loadGroup() }, [loadGroup])

  const now = group && group.id === chosen ? group : undefined
  const shown = now ?? (chosen && last?.group?.id === chosen ? last.group : undefined)
  useEffect(() => { if (id && fresh && (now || !chosen)) saveLast('groups', id, { groups: fresh, group: now }) }, [id, fresh, now, chosen])
  // Friends act on their own devices, so look again: often during a movie night, now and then otherwise.
  const busy = !!shown?.tonight
  useEffect(() => {
    if (!id) return
    const look = () => { if (!document.hidden) { loadGroup(); if (!chosen || !busy) loadList() } }
    const timer = setInterval(look, busy ? 5000 : 30000)
    document.addEventListener('visibilitychange', look)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', look) }
  }, [id, busy, chosen, loadGroup, loadList])

  return useMemo(() => ({
    /** Undefined until the list has loaded, or without an account. */
    groups,
    group: shown,
    loading: !!id && (!groups || (!!chosen && !shown)),
    failed,
    open: (g: string) => { localStorage.setItem(CURRENT, g); setCurrent(g) },
    reload: async () => { await Promise.all([loadList(), loadGroup()]) },
    /** Runs a change on the server, then shows the result. */
    act: async (name: string, args: Record<string, unknown>) => {
      try { await call(name, args) } finally { await loadGroup() }
    },
  }), [groups, shown, id, chosen, failed, loadList, loadGroup])
}

const Groups = createContext<ReturnType<typeof useGroupsValue> | null>(null)

export function GroupsProvider({ children }: { children: ReactNode }) {
  return <Groups.Provider value={useGroupsValue()}>{children}</Groups.Provider>
}

export function useGroups() {
  const g = useContext(Groups)
  if (!g) throw new Error('useGroups needs GroupsProvider')
  return g
}

/** Keeps one action at a time and the words to show if it fails. */
export function useAct() {
  const { act } = useGroups()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const run = async (name: string, args: Record<string, unknown>) => {
    if (busy) return false
    setBusy(true)
    setProblem('')
    try {
      await act(name, args)
      return true
    } catch (e) {
      setProblem((e as Error).message)
      return false
    } finally {
      setBusy(false)
    }
  }
  return { run, busy, problem, setProblem }
}

export const inviteLink = (code: string) => `${location.origin}${location.pathname}#/invite/${code}`

/** Decided less than half a day ago, so it still counts as tonight. */
export const recent = (n?: Night) => !!n?.decided && Date.now() - Date.parse(n.decided) < 12 * 3600_000
