import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { seatColors, type Profile } from './auth'
import { Face } from './Face'
import { call, useGroups } from './groups'
import { readId } from './ids'
import { listNames } from './nightRules'
import { supabase } from './supabase'

interface Someone extends Profile { link: 'none' | 'asked' | 'asking' | 'friends' | 'self' }
interface Group { name: string; full: boolean; people: Profile[] }
type Found = { key: string } & ({ person: Someone } | { group: Group } | { nobody: true } | { problem: true })

const known = { asked: 'Request already sent', friends: 'Already your friend', self: 'That is you' }

/** Shows who or which group an ID belongs to, so people see what they are adding before they add it. */
export function FindById({ onChange }: { onChange: () => void }) {
  const { open, reload } = useGroups()
  const go = useNavigate()
  const [typed, setTyped] = useState('')
  const [found, setFound] = useState<Found>()
  const [said, setSaid] = useState('')
  const [tries, setTries] = useState(0)
  const [busy, setBusy] = useState(false)
  const id = readId(typed)
  const [kind, code] = [id?.kind, id?.code ?? '']
  const now = found?.key === code ? found : undefined

  useEffect(() => {
    if (!kind) return
    let current = true
    const show = (f: Found) => { if (current) setFound(f) }
    const look = async (): Promise<Found> => {
      if (kind === 'group') {
        const group = await call<Group | null>('invite_info', { code })
        return group ? { key: code, group } : { key: code, nobody: true }
      }
      const { data, error } = await supabase.rpc('find_friend', { friend_code: code })
      if (error) throw error
      return data ? { key: code, person: data as Someone } : { key: code, nobody: true }
    }
    look().then(show, () => show({ key: code, problem: true }))
    return () => { current = false }
  }, [kind, code, tries])

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!id) return setSaid('An ID has 8 letters and numbers, like ABCD-2345.')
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
    setTyped('')
    setFound(undefined)
    onChange()
  }

  async function join() {
    if (busy) return
    setBusy(true)
    try {
      open(await call<string>('join_group', { code }))
      await reload()
      go('/group')
    } catch (e) {
      setSaid((e as Error).message)
      setBusy(false)
    }
  }

  const face = (p: Profile, i = 0) => <span key={i} className="avatar" aria-hidden="true"><Face face={p.face} color={seatColors[p.color]} /></span>

  return (
    <>
      <form className="labelled" onSubmit={submit}>
        <label htmlFor="friend-code">Add a friend or join a group</label>
        <div className="add-friend">
          <div className="field"><input id="friend-code" className={typed.includes('/') ? 'link' : undefined} value={typed} onChange={(e) => { setTyped(e.target.value); setSaid('') }} maxLength={300} placeholder="ABCD-2345" autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-describedby="friend-code-help" /></div>
          <button className="btn">Find</button>
        </div>
        <small id="friend-code-help">Type a friend's ID, or paste a group's invite link.</small>
      </form>
      <div role="status">
        {id && !now && <p className="said">Looking…</p>}
        {now && 'nobody' in now && <p className="problem">{kind === 'group' ? "No group has this link. It may be old, so ask for a new one." : 'Nobody has this ID. Check it and try again.'}</p>}
        {now && 'problem' in now && <p className="problem">Couldn't check that. Try again.</p>}
        {now && 'person' in now && (
          <div className="found">
            <span className="who">{face(now.person)}<strong>{now.person.name}</strong></span>
            {now.person.link === 'none' || now.person.link === 'asking'
              ? <button className="btn main" aria-disabled={busy} onClick={() => add(now.person)}>{now.person.link === 'none' ? 'Add friend' : 'Accept request'}</button>
              : <span className="known">{known[now.person.link]}</span>}
          </div>
        )}
        {now && 'group' in now && (
          <div className="found">
            <span><strong>{now.group.name}</strong><small>{listNames(now.group.people.map((p) => p.name))}</small></span>
            {now.group.full ? <span className="known">Full, ten people is the most</span> : <button className="btn main" aria-disabled={busy} onClick={join}>Join group</button>}
          </div>
        )}
        {said && <p className="said">{said}</p>}
      </div>
    </>
  )
}
