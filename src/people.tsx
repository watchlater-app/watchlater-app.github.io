import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { alertFriend, keepAlerts } from './alerts'
import { useAuth, type Profile } from './auth'
import { remember, type Title } from './data'
import { isLast, readLast, saveLast } from './last'
import { useStore } from './store'
import { supabase } from './supabase'
import { meet } from './ui'

export interface Person extends Profile { id: string; stats_open?: boolean }
/** A movie one friend suggested to another. The sender never sees a "no": to them it stays new. */
export interface Tip { title: Title; note: string; answer: 'new' | 'added' | 'seen' | 'watched'; who: Person }
export interface Circle { code: string; friends: Person[]; requests: Person[]; /** People who haven't answered your request. */ asked?: Person[]; received: Tip[]; sent: Tip[]; /** Keys of news they cleared, on any device. */ cleared?: string[] }
/** What became of your suggestions. Friend requests are not news: they live in Friends. */
export interface News { key: string; who: Person; title: Title; what: 'added' | 'seen' | 'watched' }
export function newsOf({ sent }: Pick<Circle, 'sent'>): News[] {
  return sent.flatMap(({ answer, who, title }) => (answer === 'new' ? [] : [{ key: `${answer} ${title.id} ${who.id}`, who, title, what: answer }]))
}
type Row = Omit<Tip, 'who'> & { from?: Person; to?: Person }

const problems: Record<string, string> = {
  not_friends: "You're not friends any more, so this can't be sent.",
  too_many_today: "That's 50 suggestions today. Send more tomorrow.",
  too_late: "It's too late to undo that here. You can still change it on the title's page.",
  list_full: 'Your list is full. Remove something first.',
}
async function call<T = void>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(name, args)
  // Someone may have answered on another device already, and then there is nothing left to do.
  if (error && error.message !== 'no_tip') throw new Error(problems[error.message] ?? "That didn't go through. Check your internet and try again.")
  return data as T
}

async function fetchCircle(id: string): Promise<Circle> {
  const [people, links, tips, asked, cleared] = await Promise.all([
    supabase.from('profiles').select('id, name, color, face, code, stats_open').order('name'),
    supabase.from('friendships').select('from_id, to_id, accepted'),
    call<{ received: Row[]; sent: Row[] }>('my_tips'),
    call<Person[]>('my_requests'),
    call<string[]>('my_cleared'),
  ])
  if (people.error || links.error) throw new Error()
  const accepted = new Set(links.data.filter((l) => l.accepted).map((l) => (l.from_id === id ? l.to_id : l.from_id)))
  const asking = new Set(links.data.filter((l) => !l.accepted && l.to_id === id).map((l) => l.from_id))
  const tip = ({ title, note, answer, from, to }: Row): Tip => ({ title, note, answer, who: (from ?? to)! })
  return {
    code: people.data.find((p) => p.id === id)?.code ?? '',
    friends: people.data.filter((p) => accepted.has(p.id)),
    requests: people.data.filter((p) => asking.has(p.id)),
    asked,
    received: tips.received.map(tip),
    sent: tips.sent.map(tip),
    cleared,
  }
}

/** Makes the names, characters and movies known to the rest of the app. */
function introduce(c: Circle) {
  meet([...c.friends, ...c.requests, ...[...c.received, ...c.sent].map((x) => x.who)])
  remember([...c.received, ...c.sent].map((x) => x.title))
}

/** Suggestions for the same movie belong on one card, newest first. */
export function cards(tips: Tip[]): { title: Title; tips: Tip[] }[] {
  const all = new Map<string, Tip[]>()
  for (const x of tips) all.set(x.title.id, [...all.get(x.title.id) ?? [], x])
  return [...all.values()].map((tips) => ({ title: tips[0]!.title, tips }))
}

function usePeopleValue() {
  const { id } = useAuth()
  const { reload: reloadList } = useStore()
  const [state, setState] = useState<{ owner: string; circle: Circle }>()
  const [failed, setFailed] = useState(false)
  /** The friend they are finding something for, from that friend's page until it is sent. */
  const [choosing, choose] = useState<string>()
  const latest = useRef(0)

  const reload = useCallback(async () => {
    // An older answer must not replace a newer one.
    const turn = ++latest.current
    if (!id) return
    try {
      const circle = await fetchCircle(id)
      if (turn !== latest.current) return
      introduce(circle)
      setState((old) => (old?.owner === id && JSON.stringify(old.circle) === JSON.stringify(circle) ? old : { owner: id, circle }))
      setFailed(false)
    } catch {
      if (turn === latest.current) setFailed(true)
    }
  }, [id])

  useEffect(() => { if (id) keepAlerts().catch(() => {}) }, [id])

  // An alert came in, or someone pressed one.
  useEffect(() => {
    if (!id || !('serviceWorker' in navigator)) return
    const hear = ({ data }: MessageEvent) => {
      if (/^#\/[\w/-]*$/.test(data?.open)) window.location.hash = data.open
      reload()
    }
    navigator.serviceWorker.addEventListener('message', hear)
    return () => navigator.serviceWorker.removeEventListener('message', hear)
  }, [id, reload])

  useEffect(() => {
    reload()
    // Friends act on their own devices, so look again now and then.
    const look = () => { if (!document.hidden) reload() }
    const timer = setInterval(look, 60_000)
    document.addEventListener('visibilitychange', look)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', look) }
  }, [reload])

  // Until the newest version arrives, what this person saw last time stands in.
  const last = useMemo(() => {
    const circle = id ? readLast('circle', id) : undefined
    if (circle) introduce(circle)
    return circle
  }, [id])
  const fresh = id && state?.owner === id ? state.circle : undefined
  useEffect(() => { if (id && fresh) saveLast('circle', id, fresh) }, [id, fresh])
  const circle = fresh ?? last

  // What came in, and what they have already looked at on this device.
  const waiting = useMemo(() => circle?.received.filter((x) => x.answer === 'new') ?? [], [circle])
  const allNews = useMemo(() => (circle ? newsOf(circle) : []), [circle])
  const news = useMemo(() => allNews.filter((x) => !circle?.cleared?.includes(x.key)), [allNews, circle])
  const keys = useMemo(() => [...waiting.map((x) => `tip ${x.title.id} ${x.who.id}`), ...news.map((x) => x.key)], [waiting, news])
  const [looked, setLooked] = useState<{ owner: string; keys: string[] }>()
  const seen = useMemo(() => (looked && looked.owner === id ? looked.keys : id ? readLast('news', id) : undefined), [id, looked])
  const look = useCallback((all: string[]) => { if (id) { saveLast('news', id, all); setLooked({ owner: id, keys: all }) } }, [id])
  // On a new device old news is not new. What waits for an answer is.
  useEffect(() => {
    if (!id || !fresh || seen) return
    // Another tab may have looked in the meantime.
    const elsewhere = readLast('news', id)
    if (elsewhere) setLooked({ owner: id, keys: elsewhere })
    else look(news.map((x) => x.key))
  }, [id, fresh, seen, news, look])
  // Looked at in one tab is looked at in all of them.
  useEffect(() => {
    if (!id) return
    const hear = (e: StorageEvent) => {
      const keys = isLast('news', e.key) && readLast('news', id)
      if (keys) setLooked({ owner: id, keys })
    }
    window.addEventListener('storage', hear)
    return () => window.removeEventListener('storage', hear)
  }, [id])
  const unseen = useMemo(() => (seen ? keys.filter((k) => !seen.includes(k)) : []), [keys, seen])
  const markSeen = useCallback(() => look(keys), [look, keys])
  // The number on the icon of the installed app.
  const open = unseen.length + (circle?.requests.length ?? 0)
  useEffect(() => { (open ? navigator.setAppBadge?.(open) : navigator.clearAppBadge?.())?.catch(() => {}) }, [open])

  const choosingFor = circle?.friends.find((p) => p.id === choosing)

  return useMemo(() => ({
    circle,
    choosingFor,
    choose,
    waiting,
    news,
    unseen,
    markSeen,
    failed,
    reload,
    suggest: async (friend: string, t: Title, why: string) => { await call('send_tip', { friend, t, why }); alertFriend(friend, t.id); await reload() },
    takeBack: async (friend: string, wanted: string) => { await call('take_back_tip', { friend, wanted }); await reload() },
    answer: async (wanted: string, reply: 'added' | 'seen' | 'no') => { await call('answer_tip', { wanted, reply }); await Promise.all([reload(), reply !== 'no' && reloadList()]) },
    undoAnswer: async (wanted: string) => { await call('undo_answer', { wanted }); await reload() },
    /** Hides these from the news, or shows them again. News that no longer exists is not kept. */
    clearNews: async (keys: string[], back = false) => {
      const cleared = new Set(circle?.cleared)
      for (const k of keys) back ? cleared.delete(k) : cleared.add(k)
      await call('keep_cleared', { wanted: allNews.map((x) => x.key).filter((k) => cleared.has(k)) })
      await reload()
    },
    accept: async (p: Person) => {
      const { error } = await supabase.from('friendships').update({ accepted: true }).eq('from_id', p.id).eq('to_id', id!)
      if (error) throw new Error("That didn't go through. Try again.")
      await reload()
    },
    /** Removes a friend, declines a request or takes one back. */
    endFriend: async (p: Person) => {
      const { error } = await supabase.from('friendships').delete().or(`and(from_id.eq.${p.id},to_id.eq.${id}),and(from_id.eq.${id},to_id.eq.${p.id})`)
      if (error) throw new Error("That didn't go through. Try again.")
      await reload()
    },
  }), [id, circle, choosingFor, waiting, news, allNews, unseen, markSeen, failed, reload, reloadList])
}

const People = createContext<ReturnType<typeof usePeopleValue> | null>(null)

export function PeopleProvider({ children }: { children: ReactNode }) {
  return <People.Provider value={usePeopleValue()}>{children}</People.Provider>
}

export function usePeople() {
  const p = useContext(People)
  if (!p) throw new Error('usePeople needs PeopleProvider')
  return p
}

/** Runs one thing at a time and keeps the words to show if it fails. */
export function useOnce() {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const run = async (what: () => Promise<unknown>) => {
    if (busy) return false
    setBusy(true)
    setProblem('')
    try {
      await what()
      return true
    } catch (e) {
      setProblem((e as Error).message)
      return false
    } finally {
      setBusy(false)
    }
  }
  return { run, busy, problem }
}
