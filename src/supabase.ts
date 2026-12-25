import { createClient } from '@supabase/supabase-js'
import { SUPABASE_URL } from './project'

// Both values are meant to be public. What people can see is decided by the rules in supabase/migrations.
const url = import.meta.env.VITE_SUPABASE_URL ?? SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_AQjB-mSw22jmMiaxxv-l5A_uw1vBpRd'

// The page address after # belongs to the app's own pages, so Supabase must not read it.
export const supabase = createClient(url, key, { auth: { detectSessionInUrl: false } })
