import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { turnOffAlerts } from './alerts'
import { explain } from './authErrors'
import { awayTooLong, markOpened } from './away'
import { faces, type FaceName } from './Face'
import { forgetLast, hasLast } from './last'
import { loginKept, resetClient, supabase, wasAway } from './supabase'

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
  /** Someone is logged in, but we can't reach the server to be sure. */
  const [cut, setCut] = useState(false)
  /** They were logged out without asking for it. */
  const [ended, setEnded] = useState(wasAway)
  const [away, setAway] = useState(wasAway)
  const was = useRef(false)
  const leaving = useRef(false)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        setUser(session.user)
        setCut(false)
        setEnded(false)
        setAway(false)
        // They have an account, so a logout must never look like an empty list.
        localStorage.removeItem(GUEST)
        setGuest(false)
        was.current = true
        return
      }
      // Bad internet can't renew a login. That is not a logout: their list and alerts stay.
      if (loginKept()) return setCut(true)
      setCut(false)
      setUser(null)
      // The same logout can be told twice, and the second time nothing is left to go by. So only ever switch this on here.
      if (leaving.current) setEnded(false)
      else if (was.current || hasLast()) setEnded(true)
      was.current = leaving.current = false
      // However someone was logged out, their list, friends and alerts leave this device too.
      forgetLast()
      turnOffAlerts().catch(() => {})
    })
    // Renewing a login on bad internet is tried for up to half a minute. Say so sooner; it goes on by itself if it works.
    const slow = setTimeout(() => { if (loginKept()) setCut(true) }, 6000)
    return () => { clearTimeout(slow); data.subscription.unsubscribe() }
  }, [])

  // A page can stay open for months. Coming back to it counts as opening the app, and starting again ends a login that is too old.
  useEffect(() => {
    const back = () => {
      if (document.visibilityState !== 'visible') return
      if (awayTooLong()) window.location.reload()
      else markOpened()
    }
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [])

  const stuck = cut && user === undefined
  useEffect(() => {
    if (!stuck) return
    const again = () => window.location.reload()
    window.addEventListener('online', again)
    return () => window.removeEventListener('online', again)
  }, [stuck])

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
    cut: stuck,
    ended,
    /** The reason was that they hadn't opened the app for a long time. */
    away,
    /** True once the name and character are the saved ones. */
    known: !!user && saved?.id === user.id,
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
    /** Sends one code to the old email and one to the new one. Asks for the password first. */
    askNewEmail: async (email: string, password: string) => {
      const check = await supabase.auth.signInWithPassword({ email: user!.email!, password })
      if (check.error) return check.error.code === 'invalid_credentials' ? 'That password is wrong.' : explain(check.error)
      const { error } = await supabase.auth.updateUser({ email })
      if (!error) return
      if (error.code === 'over_email_send_rate_limit') return 'Too many codes were sent. Wait a few minutes, then try again.'
      return error.code === 'email_exists' ? 'That email already has an account.' : error.code === 'email_address_not_authorized' ? "We can't send emails right now. Try again later." : explain(error)
    },
    /** Checks the code sent to one of the two. The email changes once both are right. */
    proveEmail: async (email: string, code: string) => {
      const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email_change' })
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
      leaving.current = true
      await supabase.auth.signOut({ scope: 'local' })
      setGone(true)
    },
    /** For a lost device. The others are out within an hour, when their login has to be renewed. */
    logOutEverywhere: async () => {
      const off = await supabase.rpc('alerts_off_everywhere')
      if (off.error) return "That didn't go through. Check your internet and try again."
      leaving.current = true
      const { error } = await supabase.auth.signOut({ scope: 'global' })
      if (!error) return
      leaving.current = false
      return "That didn't go through. Check your internet and try again."
    },
    logOut: async () => {
      leaving.current = true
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
