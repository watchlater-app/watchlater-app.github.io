import { AWAY_DAYS } from './away'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { newReset, seatColors, sendCode, useAuth, type Profile, type SeatColor } from './auth'
import { titles } from './data'
import { meant } from './emailTypo'
import { Face, faces, type FaceName } from './Face'
import { Glow, Icon, Wall } from './ui'

/** The way in: a glass ticket with an empty seat, lying on the group's posters. */
export function Door({ ticket, back, className = '', children }: { ticket: ReactNode; back?: () => void; className?: string; children: ReactNode }) {
  return (
    <div className={`door ${className}`}>
      <Glow t={titles[2]} />
      <Wall items={titles} />
      {back && <button className="glass round" onClick={back} aria-label="Back"><Icon name="back" /></button>}
      {ticket}
      <div className="door-body">{children}</div>
    </div>
  )
}

export function Seat({ who }: { who?: Omit<Profile, 'name'> }) {
  return <span className={`seat ${who ? 'taken' : ''}`}>{who && <Face key={who.face + who.color} face={who.face} color={seatColors[who.color]} />}</span>
}

function SeatTicket({ top, main, who }: { top: string; main: string; who?: Omit<Profile, 'name'> }) {
  return (
    <div className="seat-ticket glass" aria-hidden="true">
      <div><small>{top}</small><strong>{main}</strong></div>
      <div className="stub"><Seat who={who} /></div>
    </div>
  )
}

export function Welcome() {
  const { lookAround, gone, ended, away } = useAuth()
  return (
    <Door className="welcome" ticket={
      <div className="seat-ticket four glass" aria-hidden="true">
        <div><small>WatchLater</small><strong>Movies from friends</strong></div>
        <div className="stub"><Seat /><Seat /><Seat /><Seat /></div>
      </div>
    }>
      {gone && <p className="farewell" role="status">Your account is deleted.</p>}
      {ended && <p className="farewell" role="status">{away ? `You were logged out because you hadn't opened WatchLater for ${AWAY_DAYS} days. Log in again to see your list.` : 'You were logged out. Log in again to see your list.'}</p>}
      <h1>A friend knows what you'd like</h1>
      <p>Suggest a movie or series, say why, and let them decide. Keep your own list and see where to watch.</p>
      {ended
        ? <><Link className="btn main wide" to="/login">Log in</Link><Link className="btn wide" to="/join">Create account</Link></>
        : <><Link className="btn main wide" to="/join">Create account</Link><Link className="btn wide" to="/login">Log in</Link></>}
      <button className="quiet" onClick={lookAround}>Look around first</button>
    </Door>
  )
}

export function Password({ isNew = false, id = 'password', label = 'Password', value, onChange }: { isNew?: boolean; id?: string; label?: string; value: string; onChange: (v: string) => void }) {
  const [shown, setShown] = useState(false)
  return (
    <div className="labelled">
      <label htmlFor={id}>{label}</label>
      <div className="field">
        <input id={id} type={shown ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} required minLength={isNew ? 8 : undefined} autoComplete={isNew ? 'new-password' : 'current-password'} aria-describedby={isNew ? 'password-hint' : undefined} />
        <button type="button" className="show" aria-pressed={shown} aria-label="Show password" onClick={() => setShown(!shown)}><Icon name="eye" /></button>
      </div>
      {isNew && <small id="password-hint">At least 8 characters</small>}
    </div>
  )
}

export function Email({ isNew = false, id = 'email', label = 'Email', value, onChange }: { isNew?: boolean; id?: string; label?: string; value: string; onChange: (v: string) => void }) {
  const better = isNew ? meant(value) : undefined
  return (
    <div className="labelled">
      <label htmlFor={id}>{label}</label>
      <div className="field"><input id={id} type="email" inputMode="email" autoCapitalize="none" autoComplete={id === 'email' ? 'username' : 'off'} value={value} onChange={(e) => onChange(e.target.value)} required /></div>
      <div role="status">{better && <button type="button" className="quiet left" onClick={() => onChange(better)}>Did you mean {better}?</button>}</div>
    </div>
  )
}

export function Code({ id = 'code', label = 'Code from the email', value, onChange }: { id?: string; label?: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="labelled">
      <label htmlFor={id}>{label}</label>
      <div className="field"><input id={id} value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 8))} required pattern="[0-9]{8}" title="8 numbers" inputMode="numeric" autoComplete="one-time-code" /></div>
    </div>
  )
}

/** Runs one request at a time and keeps what it answered. */
function useSubmit(send: () => Promise<string | undefined>, done: () => void) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string>()
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setProblem(undefined)
    const answer = await send()
    setBusy(false)
    if (answer) setProblem(answer)
    else done()
  }
  return { busy, problem, submit }
}

export function Colours({ value, onChange }: { value: SeatColor; onChange: (c: SeatColor) => void }) {
  return (
    <fieldset className="colours">
      <legend>Your colour</legend>
      {(Object.keys(seatColors) as SeatColor[]).map((c) => (
        <label key={c} style={{ background: seatColors[c] }}><input type="radio" name="colour" checked={c === value} onChange={() => onChange(c)} /><span className="sr">{c}</span></label>
      ))}
    </fieldset>
  )
}

export function Faces({ value, color, onChange }: { value: FaceName; color: SeatColor; onChange: (f: FaceName) => void }) {
  return (
    <fieldset className="faces">
      <legend>Who is in your seat?</legend>
      {faces.map((f) => (
        <label key={f}><input type="radio" name="face" checked={f === value} onChange={() => onChange(f)} /><span className="sr">{f}</span><Face face={f} color={seatColors[color]} /></label>
      ))}
    </fieldset>
  )
}

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]!

export function Join() {
  const { signUp } = useAuth()
  const go = useNavigate()
  const [step, setStep] = useState<'seat' | 'login'>('seat')
  const [name, setName] = useState('')
  const [color, setColor] = useState(() => pick(Object.keys(seatColors) as SeatColor[]))
  const [face, setFace] = useState(() => pick(faces))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { busy, problem, submit } = useSubmit(() => signUp({ name: name.trim(), color, face }, email.trim(), password), () => go('/', { replace: true }))
  const ticket = <SeatTicket top="Your seat" main={name.trim() || 'Your name'} who={{ color, face }} />

  if (problem === 'confirm') {
    return (
      <Door ticket={ticket}>
        <h1>Check your email</h1>
        <p>Open the link we sent to {email.trim()}, then come back and log in.</p>
        <Link className="btn main wide" to="/login">Log in</Link>
      </Door>
    )
  }

  if (step === 'seat') {
    return (
      <Door ticket={ticket} back={() => go('/')}>
        <h1>Take your seat</h1>
        <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) setStep('login') }}>
          <div className="labelled">
            <label htmlFor="name">The name your friends will see</label>
            <div className="field"><input id="name" value={name} onChange={(e) => setName(e.target.value)} required pattern=".*\S.*" title="Type at least one letter" maxLength={24} autoComplete="given-name" enterKeyHint="next" /></div>
          </div>
          <Faces value={face} color={color} onChange={setFace} />
          <Colours value={color} onChange={setColor} />
          <button className="btn main wide">Next</button>
        </form>
        <p className="other">Already have an account? <Link to="/login">Log in</Link></p>
      </Door>
    )
  }

  return (
    <Door ticket={ticket} back={() => setStep('seat')}>
      <h1>How you'll log in</h1>
      <form onSubmit={submit}>
        <Email isNew value={email} onChange={setEmail} />
        <Password isNew value={password} onChange={setPassword} />
        {problem && <p className="problem" role="alert">{problem}</p>}
        <button className="btn main wide" aria-disabled={busy}>{busy ? 'Creating your account…' : 'Create account'}</button>
      </form>
      <p className="other">Friends never see your email. <Link to="/login">Log in instead</Link></p>
    </Door>
  )
}

export function Login() {
  const { logIn } = useAuth()
  const go = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { busy, problem, submit } = useSubmit(() => logIn(email.trim(), password), () => go('/', { replace: true }))
  return (
    <Door ticket={<SeatTicket top="Your seat" main="Welcome back" />} back={() => go('/')}>
      <h1>Log in</h1>
      <form onSubmit={submit}>
        <Email value={email} onChange={setEmail} />
        <Password value={password} onChange={setPassword} />
        {problem && <p className="problem" role="alert">{problem}</p>}
        <button className="btn main wide" aria-disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
      <p className="other"><Link to="/forgot" state={{ email: email.trim() }}>Forgot password?</Link></p>
      <p className="other">New here? <Link to="/join">Create account</Link></p>
    </Door>
  )
}

export function Forgot() {
  const { logIn } = useAuth()
  const go = useNavigate()
  const [email, setEmail] = useState(String(useLocation().state?.email ?? ''))
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [reset, setReset] = useState(() => newReset())
  const ask = useSubmit(() => sendCode(email.trim()), () => setSent(true))
  const save = useSubmit(async () => (await reset(email.trim(), code, password)) ?? (await logIn(email.trim(), password)), () => go('/', { replace: true }))
  const again = () => { setReset(() => newReset()); setCode(''); setSent(false) }

  if (!sent) {
    return (
      <Door ticket={<SeatTicket top="Your seat" main="We kept it for you" />} back={() => go('/login')}>
        <h1>Forgot your password?</h1>
        <p>We'll email you a code to set a new one.</p>
        <form onSubmit={ask.submit}>
          <Email value={email} onChange={setEmail} />
          {ask.problem && <p className="problem" role="alert">{ask.problem}</p>}
          <button className="btn main wide" aria-disabled={ask.busy}>{ask.busy ? 'Sending…' : 'Email me a code'}</button>
        </form>
      </Door>
    )
  }

  return (
    <Door ticket={<SeatTicket top="Your seat" main="We kept it for you" />} back={again}>
      <h1>Check your email</h1>
      <p>If {email.trim()} has an account, a code is on its way. It works for one hour. Look in spam too.</p>
      <form onSubmit={save.submit}>
        <input className="sr" type="email" value={email} autoComplete="username" readOnly tabIndex={-1} aria-hidden="true" />
        <Code value={code} onChange={setCode} />
        <Password isNew label="New password" value={password} onChange={setPassword} />
        {save.problem && <p className="problem" role="alert">{save.problem}</p>}
        <button className="btn main wide" aria-disabled={save.busy}>{save.busy ? 'Saving…' : 'Save and log in'}</button>
      </form>
      <p className="other">No code? <button className="quiet inline" onClick={again}>Send a new one</button></p>
    </Door>
  )
}
