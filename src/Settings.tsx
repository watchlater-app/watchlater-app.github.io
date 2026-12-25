import { useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth, type Profile } from './auth'
import { readCopy, writeCopy } from './copy'
import { Code, Colours, Email, Faces, Password } from './Door'
import { useStore } from './store'

/** Your name, character, password and the way out. Closed until you need them. */
export function AccountSettings({ me }: { me: Profile }) {
  const { saveProfile, changePassword, logOutEverywhere, deleteAccount } = useAuth()
  const { setLook } = useStore()
  const go = useNavigate()
  const [last, setLast] = useState('')
  const [name, setName] = useState(me.name)
  const [color, setColor] = useState(me.color)
  const [face, setFace] = useState(me.face)
  const [old, setOld] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState({ about: '', text: '', bad: false })

  async function send(e: FormEvent, about: string, work: () => Promise<string | undefined>, good: string) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    const problem = await work()
    setBusy(false)
    setSaid({ about, text: problem ?? good, bad: !!problem })
    return !problem
  }
  const answer = (about: string) => said.about === about && <p className={said.bad ? 'problem' : 'said'} role="status">{said.text}</p>

  return (
    <>
      <details className="manage">
        <summary>Name and character</summary>
        <form onSubmit={(e) => send(e, 'profile', () => saveProfile({ name: name.trim(), color, face }), 'Saved. Your friends see it too.')}>
          <div className="labelled">
            <label htmlFor="my-name">The name your friends see</label>
            <div className="field"><input id="my-name" value={name} onChange={(e) => setName(e.target.value)} required pattern=".*\S.*" maxLength={24} autoComplete="given-name" /></div>
          </div>
          <Faces value={face} color={color} onChange={setFace} />
          <Colours value={color} onChange={setColor} />
          <button className="btn main save" disabled={busy || !name.trim() || (name.trim() === me.name && color === me.color && face === me.face)}>Save</button>
        </form>
        {answer('profile')}
      </details>
      <details className="manage">
        <summary>Change password</summary>
        <form onSubmit={async (e) => { if (await send(e, 'password', () => changePassword(old, password), 'Your password is changed.')) { setOld(''); setPassword('') } }}>
          <Password id="old-password" label="Current password" value={old} onChange={setOld} />
          <Password isNew id="new-password" label="New password" value={password} onChange={setPassword} />
          <button className="btn main save" disabled={busy}>Change password</button>
        </form>
        {answer('password')}
        <p className="empty">If you ever forget it, we can email you a code to set a new one.</p>
      </details>
      <ChangeEmail />
      <SavedCopy />
      <details className="manage">
        <summary>Log out on all devices</summary>
        <p>For a lost phone or a computer you forgot. You are logged out here too. Other devices can take up to an hour.</p>
        <form onSubmit={(e) => send(e, 'everywhere', logOutEverywhere, '')}><button className="btn save" disabled={busy}>Log out everywhere</button></form>
        {answer('everywhere')}
      </details>
      <details className="manage">
        <summary>Delete account</summary>
        <p>This deletes your login, list, ratings, friends and suggestions. It can't be undone.</p>
        <form onSubmit={async (e) => { if (await send(e, 'delete', () => deleteAccount(last), '')) { setLook({ services: [] }); go('/', { replace: true }) } }}>
          <Password id="last-password" label="Your password" value={last} onChange={setLast} />
          <button className="btn danger save" disabled={busy}>{busy ? 'Deleting…' : 'Delete my account'}</button>
        </form>
        {answer('delete')}
      </details>
    </>
  )
}

/** Both inboxes get a code, so nobody can take over an account from a device left open. */
function ChangeEmail() {
  const { email, askNewEmail, proveEmail } = useAuth()
  const [next, setNext] = useState('')
  const [password, setPassword] = useState('')
  /** The change that is waiting for its codes. */
  const [sent, setSent] = useState<{ from: string; to: string }>()
  const [codes, setCodes] = useState({ from: '', to: '' })
  const [right, setRight] = useState(false)
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState({ text: '', bad: false })
  const problem = (text: string) => setSaid({ text, bad: true })
  const again = () => { setSent(undefined); setCodes({ from: '', to: '' }); setRight(false); setSaid({ text: '', bad: false }) }

  async function run(e: FormEvent, work: () => Promise<void>) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setSaid({ text: '', bad: false })
    await work()
    setBusy(false)
  }
  const ask = async () => {
    const to = next.trim().toLowerCase()
    if (to === email?.toLowerCase()) return problem('That is already your email.')
    const wrong = await askNewEmail(to, password)
    if (wrong) return problem(wrong)
    setSent({ from: email!, to })
    setPassword('')
  }
  const prove = async () => {
    if (!right) {
      const wrong = await proveEmail(sent!.from, codes.from)
      if (wrong) return problem(`${sent!.from}: ${wrong}`)
      setRight(true)
    }
    const wrong = await proveEmail(sent!.to, codes.to)
    if (wrong) return problem(`${sent!.to}: ${wrong}`)
    const to = sent!.to
    again()
    setNext('')
    setSaid({ text: `Done. From now on, log in with ${to}.`, bad: false })
  }

  return (
    <details className="manage">
      <summary>Change email</summary>
      {!sent ? (
        <form onSubmit={(e) => run(e, ask)}>
          <Email isNew id="new-email" label="New email" value={next} onChange={setNext} />
          <Password id="email-password" label="Your password" value={password} onChange={setPassword} />
          <button className="btn main save" disabled={busy}>{busy ? 'Sending…' : 'Send codes'}</button>
        </form>
      ) : (
        <form onSubmit={(e) => run(e, prove)}>
          <p>We sent a code to each email. They work for one hour. Look in spam too.</p>
          {!right && <Code id="old-code" label={`Code sent to ${sent.from}`} value={codes.from} onChange={(from) => setCodes({ ...codes, from })} />}
          <Code id="new-code" label={`Code sent to ${sent.to}`} value={codes.to} onChange={(to) => setCodes({ ...codes, to })} />
          <div className="actions"><button className="btn main" disabled={busy}>{busy ? 'Checking…' : 'Change email'}</button><button type="button" className="btn" onClick={again}>Start again</button></div>
        </form>
      )}
      {said.text && <p className={said.bad ? 'problem' : 'said'} role="status">{said.text}</p>}
      {!sent && <p className="empty">Can't open your old email any more? Save a copy of your list, then put it back in a new account.</p>}
    </details>
  )
}

/** A file to keep, and to put back here or in another account. */
function SavedCopy() {
  const { items, loading, putBack } = useStore()
  const file = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState({ text: '', bad: false })
  const amount = Object.keys(items).length

  function save() {
    const { name, text } = writeCopy(items)
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    link.download = name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
    setSaid({ text: `Saved as ${name}.`, bad: false })
  }
  async function back(chosen: File | undefined) {
    if (!chosen || busy) return
    const found = chosen.size < 40_000_000 ? readCopy(await chosen.text().catch(() => '')) : undefined
    if (file.current) file.current.value = ''
    if (!found) return setSaid({ text: "That file isn't a WatchLater copy.", bad: true })
    setBusy(true)
    const added = await putBack(found)
    setBusy(false)
    if (added === undefined) return setSaid({ text: "Not everything was put back. Check your internet, then try again.", bad: true })
    setSaid({ text: added ? `${added.toLocaleString('en')} ${added === 1 ? 'title is' : 'titles are'} back.` : 'Everything in that copy is already on your list.', bad: false })
  }

  return (
    <details className="manage">
      <summary>Save a copy of your list</summary>
      <p>A file with your titles and stars, in case something goes wrong. Friends and suggestions are not in it.</p>
      <div className="actions">
        <button className="btn main" disabled={loading || !amount} onClick={save}>Save a copy</button>
        <button className="btn" disabled={loading || busy} onClick={() => file.current?.click()}>{busy ? 'Putting back…' : 'Put a copy back'}</button>
      </div>
      <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Saved copy" onChange={(e) => back(e.target.files?.[0])} />
      {said.text && <p className={said.bad ? 'problem' : 'said'} role="status">{said.text}</p>}
    </details>
  )
}
