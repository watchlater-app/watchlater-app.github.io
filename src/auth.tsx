import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { turnOffAlerts } from './alerts'
import { explain } from './authErrors'
import { faces, type FaceName } from './Face'
import { forgetLast } from './last'
import { resetClient, supabase } from './supabase'

export const seatColors = { amber: '#d9ad65', coral: '#e58f7b', blue: '#7ca6c7', sage: '#9cc29a', lavender: '#b9a5dc' }
export type SeatColor = keyof typeof seatColors
export interface Profile { name: string; color: SeatColor; face: FaceName }

const GUEST = 'watchlater-guest'

/** What the person typed when they signed up. It covers the moment before the saved profile arrives. */
function typed(user: User): Profile {
  const { name, color, face } = user.user_metadata
  return { name: String(name || 'Friend'), color: color in seatColors ? color : 'amber', face: faces.includes(face) ? face : 'beanie' }
}

/** Emails a code for a new password. It never says whether the email has an account. */
export async function sendCode(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email)
  if (!error) return
  if (error.code === 'over_email_send_rate_limit') return 'Too many codes were sent. Wait a few minutes, then try again.'
  return error.code === 'email_address_not_authorized' ? "We can't send emails right now. Try again later." : explain(error)
}

/** Swaps the emailed code for a new password. A code works once, so it is not asked for again if only the password was refused. */
export function newReset() {
  const temporary = resetClient()
  let proven = false
  return async (email: string, code: string, password: string) => {
    if (!proven) {
      const { error } = await temporary.auth.verifyOtp({ email, token: code, type: 'recovery' })
      if (error) return explain(error)
      proven = true
    }
    const { error } = await temporary.auth.updateUser({ password })
    if (error) return explain(error)
    // Whoever else was logged in with the old password is out now.
    await temporary.auth.signOut({ scope: 'global' })
  }
}

function useAuthValue() {
  const [user, setUser] = useState<User | null>()
  const [saved, setSaved] = useState<Profile & { id: string }>()
  const [guest, setGuest] = useState(() => localStorage.getItem(GUEST) === '1')

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  // However someone was logged out, their list, friends and alerts leave this device too.
  useEffect(() => { if (user === null) { forgetLast(); turnOffAlerts().catch(() => {}) } }, [user])

  // Says goodbye once, after someone deleted their account.
  const [gone, setGone] = useState(false)
  useEffect(() => { if (user) setGone(false) }, [user])

  const id = user?.id
  useEffect(() => {
    if (!id) return
    let current = true
    supabase.from('profiles').select('id, name, color, face').eq('id', id).maybeSingle().then(({ data }) => {
      if (current && data) setSaved(data)
    })
    return () => { current = false }
  }, [id])

  return {
    /** False until we know whether someone is logged in. */
    ready: user !== undefined,
    me: user ? (saved?.id === user.id ? saved : typed(user)) : null,
    id,
    email: user?.email,
    guest,
    gone,
    lookAround: () => { localStorage.setItem(GUEST, '1'); setGuest(true) },
    /** Returns an error to show, 'confirm' if an email link must be opened first, or nothing. */
    signUp: async (profile: Profile, email: string, password: string) => {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: profile } })
      if (error) return explain(error)
      return data.session ? undefined : 'confirm'
    },
    logIn: async (email: string, password: string) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      return error ? explain(error) : undefined
    },
    /** Changes the name, character and colour friends see. */
    saveProfile: async (profile: Profile) => {
      if (!id) return
      const { error } = await supabase.from('profiles').update(profile).eq('id', id)
      if (error) return "That wasn't saved. Check your internet and try again."
      setSaved({ id, ...profile })
    },
    /** Asks for the old password first, so a device left open can't lock its owner out. */
    changePassword: async (old: string, password: string) => {
      const check = await supabase.auth.signInWithPassword({ email: user!.email!, password: old })
      if (check.error) return check.error.code === 'invalid_credentials' ? 'Your current password is wrong.' : explain(check.error)
      const { error } = await supabase.auth.updateUser({ password, current_password: old })
      return error ? explain(error) : undefined
    },
    /** Deletes the account for good. Asks for the password first, like changing it. */
    deleteAccount: async (password: string) => {
      const check = await supabase.auth.signInWithPassword({ email: user!.email!, password })
      if (check.error) return check.error.code === 'invalid_credentials' ? 'That password is wrong. Nothing was deleted.' : explain(check.error)
      const { error } = await supabase.rpc('delete_account')
      if (error) return "That didn't go through. Try again."
      localStorage.removeItem(GUEST)
      setGuest(false)
      await supabase.auth.signOut({ scope: 'local' })
      setGone(true)
    },
    logOut: async () => {
      localStorage.removeItem(GUEST)
      setGuest(false)
      await supabase.auth.signOut({ scope: 'local' })
    },
  }
}

const Auth = createContext<ReturnType<typeof useAuthValue> | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  return <Auth.Provider value={useAuthValue()}>{children}</Auth.Provider>
}

export function useAuth() {
  const a = useContext(Auth)
  if (!a) throw new Error('useAuth needs AuthProvider')
  return a
}
