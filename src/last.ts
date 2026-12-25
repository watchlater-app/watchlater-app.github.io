import type { GroupCard, GroupState } from './groups'
import type { List } from './list'
import type { Circle } from './people'

/** What someone saw last time on this device. It shows at once, while the newest version loads. */
interface Last {
  list: List
  groups: { groups: GroupCard[]; group?: GroupState }
  /** Friends, requests and suggestions. */
  circle: Circle
  /** The notifications they have looked at. */
  news: string[]
}

// Change the number when the shape of the data changes, so an old copy is never read.
const key = (what: keyof Last) => `watchlater-last-1-${what}`
/** A longer list would fill the space browsers give us, and settings are saved there too. */
export const MOST = 1000

export function readLast<K extends keyof Last>(what: K, owner: string): Last[K] | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(key(what)) ?? 'null')
    return saved?.owner === owner ? saved.data : undefined
  } catch {
    return undefined
  }
}

export function saveLast<K extends keyof Last>(what: K, owner: string, data: Last[K]) {
  try {
    if (what === 'list' && Object.keys(data).length > MOST) localStorage.removeItem(key(what))
    else localStorage.setItem(key(what), JSON.stringify({ owner, data }))
  } catch {
    // Private browsing can refuse storage. The app then loads as if it were the first time.
  }
}

/** True if another tab just changed this. */
export const isLast = (what: keyof Last, changed: string | null) => changed === key(what)

/** Someone used the app here before. */
export const hasLast = () => localStorage.getItem(key('circle')) !== null

/** For logging out, so the next person on this device sees nothing. */
export function forgetLast() {
  for (const what of ['list', 'groups', 'circle', 'news'] as const) localStorage.removeItem(key(what))
}
