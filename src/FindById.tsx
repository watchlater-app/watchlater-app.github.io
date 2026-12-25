import { useEffect, useState, type FormEvent } from 'react'
import { alertRequest } from './alerts'
import { seatColors, type Profile } from './auth'
import { Face } from './Face'
import { readId } from './ids'
import { supabase } from './supabase'

interface Someone extends Profile { link: 'none' | 'asked' | 'asking' | 'friends' | 'self' }
type Found = { key: string } & ({ person: Someone } | { nobody: true } | { problem: true })

const known = { asked: 'Request already sent', friends: 'Already your friend', self: 'That is you' }

/** Shows who an ID belongs to, so people see what they are adding before they add it. */
export function FindById({ onChange }: { onChange: () => void }) {
  const [typed, setTyped] = useState('')
  const [found, setFound] = useState<Found>()
  const [said, setSaid] = useState('')
  const [tries, setTries] = useState(0)
  const [busy, setBusy] = useState(false)
  const id = readId(typed)
  const code = id?.kind === 'friend' ? id.code : ''
  const now = found?.key === code ? found : undefined

  useEffect(() => {
    if (!code) return
    let current = true
    const show = (f: Found) => { if (current) setFound(f) }
    const look = async (): Promise<Found> => {
      const { data, error } = await supabase.rpc('find_friend', { friend_code: code })
      if (error) throw error
      return data ? { key: code, person: data as Someone } : { key: code, nobody: true }
    }
    look().then(show, () => show({ key: code, problem: true }))
    return () => { current = false }
  }, [code, tries])

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!code) return setSaid('An ID has 8 letters and numbers, like ABCD-2345.')
    setFound(undefined)
    setTries((n) => n + 1)
  }

  async function add(who: Someone) {
    if (busy) return
    setBusy(true)
    const { data, error } = await supabase.rpc('add_friend', { friend_code: code })
    setBusy(false)
    if (error || (data !== 'asked' && data !== 'friends')) return setSaid("That didn't go through. Try again.")
    setSaid(data === 'friends' ? `You and ${who.name} are friends now.` : `Request sent. You'll be friends once ${who.name} accepts.`)
    if (data === 'asked') alertRequest(code)
    setTyped('')
    setFound(undefined)
    onChange()
  }

  const face = (p: Profile) => <span className="avatar" aria-hidden="true"><Face face={p.face} color={seatColors[p.color]} /></span>

  return (
    <>
      <form className="labelled" onSubmit={submit}>
        <label htmlFor="friend-code">Your friend's ID</label>
        <div className="add-friend">
          <div className="field"><input id="friend-code" value={typed} onChange={(e) => { setTyped(e.target.value); setSaid('') }} maxLength={300} placeholder="ABCD-2345" autoComplete="off" autoCapitalize="characters" spellCheck={false} /></div>
          <button className="btn">Find</button>
        </div>
      </form>
      <div role="status">
        {code && !now && <p className="said">Looking…</p>}
        {now && 'nobody' in now && <p className="problem">Nobody has this ID. Check it and try again.</p>}
        {now && 'problem' in now && <p className="problem">Couldn't check that. Try again.</p>}
        {now && 'person' in now && (
          <div className="found">
            <span className="who">{face(now.person)}<strong>{now.person.name}</strong></span>
            {now.person.link === 'none' || now.person.link === 'asking'
              ? <button className="btn main" aria-disabled={busy} onClick={() => add(now.person)}>{now.person.link === 'none' ? 'Add friend' : 'Accept request'}</button>
              : <span className="known">{known[now.person.link]}</span>}
          </div>
        )}
        {said && <p className="said">{said}</p>}
      </div>
    </>
  )
}
