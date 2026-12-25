import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth, type Profile } from './auth'
import { ME, titles } from './data'
import { Door, Seat } from './Door'
import { call, inviteLink, recent, useAct, useGroups, type GroupState, type Night } from './groups'
import { listNames } from './nightRules'
import { Result } from './NightPage'
import { useStore } from './store'
import { Avatar, Glow, Icon, People, person, Poster, PosterLink, Shelf, Wall } from './ui'

const PENDING = 'watchlater-invite'
/** Where to go after creating an account or logging in: back to the invite, if there was one. */
export const afterDoor = () => { const code = sessionStorage.getItem(PENDING); return code ? `/invite/${code}` : '/' }

export function NewGroup() {
  const { open, reload, groups } = useGroups()
  const go = useNavigate()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  async function create(e: FormEvent) {
    e.preventDefault()
    if (busy || !name.trim()) return
    setBusy(true)
    try {
      open(await call<string>('create_group', { group_name: name }))
      await reload()
      go('/group', { replace: true })
    } catch (err) {
      setProblem((err as Error).message)
      setBusy(false)
    }
  }
  return (
    <Door className="new-group" back={groups?.length ? () => go('/group') : undefined} ticket={<GroupTicket name={name.trim() || 'Your group'} top="A new group" people={[]} me />}>
      <h1>Start a group</h1>
      <form onSubmit={create}>
        <div className="labelled">
          <label htmlFor="group-name">What is it called?</label>
          <div className="field"><input id="group-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={30} placeholder="Friday film club" autoComplete="off" /></div>
        </div>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <button className="btn main wide" aria-disabled={busy}>{busy ? 'Starting…' : 'Start the group'}</button>
      </form>
      <p className="other">Got an invite link? Open it to join that group.</p>
    </Door>
  )
}

/** A glass ticket with ten seats. The empty ones are really empty. */
function GroupTicket({ name, top, people, me: mine = false }: { name: string; top: string; people: Profile[]; me?: boolean }) {
  const { me } = useAuth()
  const taken = [...people, ...(mine && me ? [me] : [])]
  return (
    <div className="seat-ticket four ten glass" aria-hidden="true">
      <div><small>{top}</small><strong>{name}</strong></div>
      <div className="stub">{Array.from({ length: 10 }, (_, i) => <Seat key={i} who={taken[i]} />)}</div>
    </div>
  )
}

interface Info { name: string; full: boolean; people: Profile[] }

export function Invite() {
  const code = useParams().code ?? ''
  const { me } = useAuth()
  const { open, reload } = useGroups()
  const go = useNavigate()
  const [info, setInfo] = useState<Info | null>()
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const tried = useRef(false)

  useEffect(() => {
    let current = true
    call<Info | null>('invite_info', { code }).then((i) => { if (current) setInfo(i) }, (e) => { if (current) setProblem(e.message) })
    return () => { current = false }
  }, [code])

  async function join() {
    if (busy) return
    setBusy(true)
    setProblem('')
    sessionStorage.removeItem(PENDING)
    try {
      open(await call<string>('join_group', { code }))
      await reload()
      go('/group', { replace: true })
    } catch (e) {
      setProblem((e as Error).message)
      setBusy(false)
    }
  }
  // They already chose to join before making the account, so don't ask twice.
  useEffect(() => {
    if (me && !tried.current && sessionStorage.getItem(PENDING) === code) { tried.current = true; join() }
  })

  if (info === null) {
    return <Door ticket={<GroupTicket name="No group here" top="Invite" people={[]} />}><h1>This link doesn't work</h1><p>It may be old. Ask your friend to send a new one.</p><Link className="btn main wide" to="/">Go to WatchLater</Link></Door>
  }
  const keep = () => sessionStorage.setItem(PENDING, code)
  return (
    <Door ticket={<GroupTicket name={info?.name ?? '…'} top="You're invited to" people={info?.people ?? []} />}>
      <h1>{info ? `Join ${info.name}` : 'Opening the invite…'}</h1>
      {info && <p>{listNames(info.people.map((p) => p.name))} {info.people.length > 1 ? 'are' : 'is'} in this group. You'll share a list and choose movies together.</p>}
      {problem && <p className="problem" role="alert">{problem}</p>}
      {info?.full ? <p className="problem">This group is full. Ten people is the most.</p> : info && (me
        ? <button className="btn main wide" aria-disabled={busy} onClick={join}>{busy ? 'Joining…' : 'Join the group'}</button>
        : <><Link className="btn main wide" to="/join" onClick={keep}>Create account and join</Link><Link className="btn wide" to="/login" onClick={keep}>Log in and join</Link></>)}
      {me && <Link className="quiet center" to="/">Not now</Link>}
    </Door>
  )
}

function InviteButtons({ g }: { g: GroupState }) {
  const [said, setSaid] = useState('')
  const link = inviteLink(g.invite)
  if (g.people.length >= 10) return <p className="empty">All ten seats are taken.</p>
  async function copy() {
    try { await navigator.clipboard.writeText(link); setSaid('Link copied. Send it to your friends.') } catch { setSaid(link) }
  }
  async function share() {
    if (!navigator.share) return copy()
    try { await navigator.share({ title: g.name, text: `Join ${g.name} on WatchLater`, url: link }) } catch { /* They closed the share sheet. */ }
  }
  return (
    <>
      <div className="actions"><button className="btn main" onClick={share}>Invite friends</button>{'share' in navigator && <button className="btn" onClick={copy}>Copy invite link</button>}</div>
      <p className="said" role="status">{said}</p>
    </>
  )
}

const nightButton = { suggest: 'Suggest a movie', cut: 'Cross one out', vote: 'Vote', done: '' }
export const nightAction = (g: GroupState) => (g.tonight ? (g.tonight.seats.some((s) => s.id === ME && !s.away) ? 'Go to the table' : nightButton[g.tonight.step]) : recent(g.past[0]) ? "See tonight's ticket" : 'Start a movie night')

export function RealGroup() {
  const { groups, group: g, loading, failed, reload, open } = useGroups()
  const { items } = useStore()
  if (failed && !g) return <><h1>Group</h1><p className="problem">Couldn't open your groups. <button className="quiet inline" onClick={reload}>Try again</button></p></>
  if (loading) return <p className="empty" role="status">Opening your group…</p>
  if (!g) return <NewGroup />
  const alone = g.people.length === 1
  const shared = g.shared.map((s) => s.title)
  const by = [...new Set(g.shared.map((s) => s.by))]
  return (
    <>
      <Glow t={shared[0]} />
      {groups!.length > 1 && (
        <div className="chips switcher" role="group" aria-label="Your groups">
          {groups!.map((x) => <button key={x.id} aria-pressed={x.id === g.id} onClick={() => open(x.id)}>{x.name}</button>)}
        </div>
      )}
      {alone ? (
        <section className="alone">
          <GroupTicket name={g.name} top="First member" people={[]} me />
          <h1>Your film club starts here</h1>
          <p className="hint">Send the link to your friends. They take a seat when they open it.</p>
          <InviteButtons g={g} />
        </section>
      ) : (
        <section className="hero group-hero">
          <Wall items={[...shared, ...titles].slice(0, Math.max(shared.length, 9))} />
          <div className="hero-text">
            <h1>{g.name}</h1>
            <p className="who"><People ids={g.people.map((p) => p.id)} /><span>{g.people.length > 4 ? `${g.people.length} people` : listNames([...g.people.filter((p) => p.id !== ME).map((p) => p.name), 'you'])}</span></p>
            <Link className="btn main" to="/vote">{nightAction(g)}</Link>
          </div>
        </section>
      )}

      {shared.length ? by.map((who) => (
        <section key={who} className="brings">
          <h2><Avatar id={who ?? ''} />{person(who ?? '').name} brought</h2>
          <Shelf>
            {g.shared.filter((s) => s.by === who).map(({ title: t }) => <PosterLink key={t.id} t={t} note={<span><b>{t.title}</b><br />{t.genres[0]}{items[t.id]?.status === 'watched' && <span className="tag">, seen</span>}</span>} />)}
          </Shelf>
        </section>
      )) : <section><h2>Shared list</h2><p className="empty">Nothing here yet. <Link to="/search">Find a movie</Link>, open it and choose Share it.</p></section>}

      {g.past.length > 0 && (
        <section>
          <h2>Past movie nights</h2>
          <Shelf className="stubs">{g.past.map((n) => <Stub key={n.id} n={n} />)}</Shelf>
        </section>
      )}
      {!alone && <section><h2>Invite</h2><InviteButtons g={g} /></section>}
      <Manage key={g.id} g={g} />
    </>
  )
}

function Stub({ n }: { n: Night }) {
  if (!n.winner) return null
  return (
    <Link className="stub-link" to={`/night/${n.id}`}>
      <Poster t={n.winner} bare />
      <span><b>{n.winner.title}</b><small>{new Date(n.decided!).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}</small><People ids={n.seats.filter((s) => !s.away).slice(0, 5).map((s) => s.id)} /></span>
    </Link>
  )
}

export function PastNight() {
  const { group: g, loading } = useGroups()
  const id = useParams().id
  const n = g?.past.find((x) => x.id === id)
  if (loading) return <p className="empty" role="status">Opening the ticket…</p>
  if (!g || !n) return <><h1>Not found</h1><p className="empty">That ticket isn't here. <Link to="/group">Back to your group</Link></p></>
  return <Result g={g} n={n}><Link className="btn" to="/group">Back to the group</Link></Result>
}

function Manage({ g }: { g: GroupState }) {
  const { id } = useAuth()
  const { reload } = useGroups()
  const { run, busy, problem } = useAct()
  const [name, setName] = useState(g.name)
  const [sure, setSure] = useState('')
  const [said, setSaid] = useState('')
  const owner = g.owner === ME
  const done = async (ok: Promise<boolean>, text: string) => { if (await ok) { setSaid(text); reload() } setSure('') }
  return (
    <details className="manage">
      <summary>Group settings</summary>
      {owner && (
        <form className="labelled" onSubmit={(e) => { e.preventDefault(); done(run('rename_group', { g: g.id, group_name: name }), 'Name saved.') }}>
          <label htmlFor="rename">Group name</label>
          <div className="add-friend plain"><div className="field"><input id="rename" value={name} onChange={(e) => setName(e.target.value)} required maxLength={30} autoComplete="off" /></div><button className="btn" disabled={busy || !name.trim() || name.trim() === g.name}>Save</button></div>
        </form>
      )}
      {g.people.map((p) => (
        <div key={p.id} className="line">
          <span className="who"><Avatar id={p.id} />{person(p.id).name}{p.id === g.owner && <small className="hint">owner</small>}</span>
          {owner && p.id !== ME && (sure === p.id
            ? <span className="pair"><button className="btn danger" disabled={busy} onClick={() => done(run('leave_group', { g: g.id, who: p.id }), `${p.name} was removed, and the old invite link stopped working.`)}>Remove {p.name}</button><button className="btn" onClick={() => setSure('')}>Keep</button></span>
            : <button className="btn" aria-label={`Remove ${p.name}`} onClick={() => setSure(p.id)}>Remove</button>)}
        </div>
      ))}
      {owner && <div className="line"><span>New invite link<small className="hint block">The old link stops working</small></span><button className="btn" disabled={busy} onClick={() => done(run('new_invite', { g: g.id }), 'The invite link is new now.')}>Change</button></div>}
      <div className="line">
        <span>{g.people.length === 1 ? 'Delete this group' : 'Leave this group'}</span>
        {sure === 'leave'
          ? <span className="pair"><button className="btn danger" disabled={busy} onClick={async () => { try { await call('leave_group', { g: g.id, who: id }) } catch (e) { setSaid((e as Error).message) } reload() }}>{g.people.length === 1 ? 'Delete it' : 'Leave'}</button><button className="btn" onClick={() => setSure('')}>Stay</button></span>
          : <button className="btn" onClick={() => setSure('leave')}>{g.people.length === 1 ? 'Delete' : 'Leave'}</button>}
      </div>
      <Link className="btn new" to="/group/new"><Icon name="plus" />Start another group</Link>
      <p className="said" role="status">{problem || said}</p>
    </details>
  )
}
