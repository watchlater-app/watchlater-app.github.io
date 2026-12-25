import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth, type Profile } from './auth'
import { Colours, Faces, Password } from './Door'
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
