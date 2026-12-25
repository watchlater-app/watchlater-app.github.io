import { beforeEach, expect, test, vi } from 'vitest'
import { AWAY_DAYS, awayTooLong, endOldLogin, markOpened } from './away'

const DAY = 86_400_000
const now = Date.UTC(2027, 5, 1)
let kept: Record<string, string>

beforeEach(() => {
  kept = { login: 'x' }
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => kept[k] ?? null,
    setItem: (k: string, v: string) => { kept[k] = v },
    removeItem: (k: string) => { delete kept[k] },
  })
})

test('people logged in before this existed stay logged in, and start counting', () => {
  expect(endOldLogin('login', now)).toBe(false)
  expect(kept.login).toBe('x')
  expect(awayTooLong(now + (AWAY_DAYS + 1) * DAY)).toBe(true)
})

test('a login ends after 90 days away, not on day 90', () => {
  markOpened(now)
  expect(endOldLogin('login', now + AWAY_DAYS * DAY)).toBe(false)
  expect(kept.login).toBe('x')
  expect(endOldLogin('login', now + (2 * AWAY_DAYS + 1) * DAY)).toBe(true)
  expect(kept.login).toBeUndefined()
})

test('every visit starts the count again, and logging back in is not ended twice', () => {
  markOpened(now)
  expect(endOldLogin('login', now + 91 * DAY)).toBe(true)
  kept.login = 'new'
  expect(endOldLogin('login', now + 92 * DAY)).toBe(false)
  expect(kept.login).toBe('new')
})

test('nobody logged in, a broken date or a clock set back never ends anything', () => {
  delete kept.login
  markOpened(now)
  expect(endOldLogin('login', now + 200 * DAY)).toBe(false)
  kept.login = 'x'
  kept['watchlater-opened'] = 'oops'
  expect(endOldLogin('login', now)).toBe(false)
  markOpened(now + 400 * DAY)
  expect(endOldLogin('login', now)).toBe(false)
  expect(awayTooLong(now + 91 * DAY)).toBe(true)
})
