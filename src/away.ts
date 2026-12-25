/** After this long without opening the app, someone has to log in again. */
export const AWAY_DAYS = 90

const KEY = 'watchlater-opened'
const read = (key: string) => { try { return localStorage.getItem(key) } catch { return null } }

/** True if the last visit on this device was too long ago. A device without a last visit starts counting now. */
export function awayTooLong(now = Date.now()) {
  const opened = Number(read(KEY))
  return opened > 0 && now - opened > AWAY_DAYS * 86_400_000
}

export function markOpened(now = Date.now()) {
  try { localStorage.setItem(KEY, String(now)) } catch { /* Private browsing can refuse storage. */ }
}

/**
 * Runs before the login is read, so it works without internet too and nothing personal shows for a moment.
 * Returns true if it ended a login.
 */
export function endOldLogin(loginKey: string, now = Date.now()) {
  const ended = awayTooLong(now) && read(loginKey) !== null
  if (ended) localStorage.removeItem(loginKey)
  markOpened(now)
  return ended
}
