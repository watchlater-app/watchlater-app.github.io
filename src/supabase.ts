import { createClient } from '@supabase/supabase-js'
import { endOldLogin } from './away'
import { SUPABASE_URL } from './project'

// Both values are meant to be public. What people can see is decided by the rules in supabase/migrations.
const url = import.meta.env.VITE_SUPABASE_URL ?? SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_AQjB-mSw22jmMiaxxv-l5A_uw1vBpRd'

const LOGIN = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`

/** True while a login is kept on this device, even if it can't be renewed right now. */
export const loginKept = () => { try { return !!localStorage.getItem(LOGIN) } catch { return false } }

/** True if this visit started with a login that was too old. */
export const wasAway = endOldLogin(LOGIN)

// The page address after # belongs to the app's own pages, so Supabase must not read it.
export const supabase = createClient(url, key, { auth: { detectSessionInUrl: false } })

/** A second, forgetful connection for resetting a password, so nobody is logged in before the new password is saved. */
export const resetClient = () => createClient(url, key, { auth: { detectSessionInUrl: false, persistSession: false, autoRefreshToken: false, storageKey: 'watchlater-reset' } })
