import { useEffect, useState, type CSSProperties } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Friends } from './Friends'
import { byId, friends, groupName, isReal, ME, titles, type Title } from './data'
import { useAuth } from './auth'
import { useStore } from './store'
import { Corridor, RoomHead, roomOf, rooms, type Room } from './Rooms'
import { AccountSettings } from './Settings'
import { Table } from './Table'
import { useAct, useGroups, recent } from './groups'
import { nightAction } from './GroupPages'
import { listNames, standing } from './nightRules'
import { NightTicket, SuggestTonight } from './NightPage'
import { SampleTicket } from './Ticket'
import { findTitles, fullTitle, popularTitles, roomTitles } from './tmdb'
import { candidates } from './vote'
import { WhereToWatch } from './WhereToWatch'
import { Avatar, calm, facts, Glow, Icon, People, person, Poster, PosterLink, Scene, SceneLink, Stars, Wall } from './ui'

const everyone = [ME, ...friends.map((f) => f.id)]

const names = (ids: string[]) => listNames(ids.map((id) => person(id).name))

const voteButton = { suggest: 'Join the vote', cut: 'Finish your vote', vote: 'Finish your vote', result: "See tonight's ticket" }

/** Moves on by itself until someone picks a poster. */
function useTurning(items: Title[], hold: boolean) {
  const [at, setAt] = useState(0)
  const [touched, setTouched] = useState(false)
  const still = touched || hold || items.length < 2 || calm()
  useEffect(() => {
    if (still) return
    const timer = setInterval(() => { if (!document.hidden) setAt((n) => n + 1) }, 6000)
    return () => clearInterval(timer)
  }, [still])
  return { t: items[at % items.length], touched, pick: (x: Title) => { setTouched(true); setAt(items.indexOf(x)) } }
}

/** Home for someone with an account: tonight's real table, or something to start one with. */
export function Home() {
  const s = useStore()
  const { group: g, groups, loading } = useGroups()
  const n = g?.tonight
  const last = g && !n && recent(g.past[0]) ? g.past[0] : undefined
  const at = g && n ? standing(g, n) : null
  const unseen = g?.shared.filter((x) => s.items[x.title.id]?.status !== 'watched') ?? []
  // The table never pretends: what friends suggested, else what they shared, else what is popular.
  const from = at?.table.length ? 'tonight' : unseen.length >= 2 ? 'shared' : 'popular'
  const spin = <T,>(all: T[]) => all.map((_, i) => all[(i + s.round * 5) % all.length]!).slice(0, 5)
  const items = from === 'tonight' ? at!.table.slice(0, 6) : from === 'shared' ? spin(unseen).map((x) => x.title) : spin(s.pool ?? titles)
  const by = (id: string) => (from === 'tonight' ? n!.seats.filter((x) => x.suggested.includes(id)).map((x) => x.id) : from === 'shared' ? unseen.filter((x) => x.title.id === id && x.by).map((x) => x.by!) : [])
  const { t, touched, pick } = useTurning(items, !!last)
  const [deal] = useState(() => !sessionStorage.getItem('dealt'))
  useEffect(() => sessionStorage.setItem('dealt', '1'), [])
  const shown = last?.winner ?? t
  const fans = shown ? by(shown.id) : []
  const fromFriends = unseen.filter((x) => x.by && x.by !== ME && !s.items[x.title.id])
  return (
    <>
      <Glow t={shown} />
      <section className="hero home-hero">
        {shown && <Scene t={shown} />}
        <header><span className="brand">WatchLater</span>{g && <Link className="club glass" to="/group"><People ids={g.people.slice(0, 5).map((p) => p.id)} /><span>{g.name}</span></Link>}</header>
        <div className="hero-text">
          <h1>{last ? 'Tonight is decided' : 'What are we watching tonight?'}</h1>
          {last ? <NightTicket g={g!} n={last} /> : (
            <>
              <Table className={deal ? 'deal' : ''} items={items} chosen={shown ? [shown.id] : []} by={by} onPick={pick} label={from === 'popular' ? 'Popular this week' : from === 'shared' ? 'From your shared list' : 'Suggested for tonight'} />
              {shown && <p className="who" aria-live={touched ? 'polite' : 'off'}><People ids={fans} /><span>{fans.length ? `${names(fans)} ${from === 'tonight' ? 'suggested' : 'shared'} ` : s.pool ? 'Popular this week: ' : ''}<Link to={`/title/${shown.id}`}>{shown.title}</Link></span></p>}
            </>
          )}
          {loading ? <span className="btn main wide" aria-disabled="true">Opening your group…</span> : <Link className="btn main wide" to={g ? '/vote' : '/group'}>{g ? nightAction(g) : groups ? 'Start a group with friends' : 'Open your groups'}</Link>}
        </div>
      </section>

      <section>
        <h2>Your list</h2>
        {s.pending.length ? (
          <div className="row">{s.pending.map((x) => <PosterLink key={x.id} t={x} />)}</div>
        ) : (
          <p className="empty">{s.loading ? 'Loading your list…' : 'Nothing waiting.'} <Link to="/search">Find something to watch</Link></p>
        )}
      </section>
      {fromFriends.length > 0 && (
        <section>
          <h2>From your friends</h2>
          <div className="row scenes">{fromFriends.slice(0, 12).map((x) => <SceneLink key={x.title.id} t={x.title} by={x.by!} />)}</div>
        </section>
      )}
    </>
  )
}

/** Home with the sample club, for people looking around without an account. */
export function SampleHome() {
  const s = useStore()
  const suggested = candidates(s.picks).map(byId).filter((t): t is Title => !!t)
  const suggestedBy = (id: string) => friends.filter((f) => s.picks[f.id]!.includes(id)).map((f) => f.id)
  // The posters are dealt onto the table once per visit, not every time Home opens.
  const [deal] = useState(() => !sessionStorage.getItem('dealt'))
  useEffect(() => sessionStorage.setItem('dealt', '1'), [])
  const winner = byId(s.vote.winner ?? '')
  const turning = useTurning(suggested, !!winner)
  const { touched, pick } = turning
  const t = winner ?? turning.t!
  const fans = suggestedBy(t.id)
  const fromFriends = s.group.filter((g) => g.by !== ME && !s.items[g.id])

  return (
    <>
      <Glow t={t} />
      <section className="hero home-hero">
        <Scene t={t} />
        <header><span className="brand">WatchLater</span><Link className="club glass" to="/group"><People ids={everyone} />{groupName}</Link></header>
        <div className="hero-text">
          <h1>{winner ? 'Tonight is decided' : 'What are we watching tonight?'}</h1>
          {winner ? <SampleTicket t={winner} vote={s.vote} /> : (
            <>
              <Table className={deal ? 'deal' : ''} items={suggested} chosen={[t.id]} by={suggestedBy} onPick={pick} label="Suggested for tonight" />
              <p className="who" aria-live={touched ? 'polite' : 'off'}><People ids={fans} /><span>{names(fans)} picked <Link to={`/title/${t.id}`}>{t.title}</Link></span></p>
            </>
          )}
          <Link className="btn main wide" to="/vote">{voteButton[s.vote.step]}</Link>
        </div>
      </section>

      <section>
        <h2>Your list</h2>
        {s.pending.length ? (
          <div className="row">{s.pending.map((x) => <PosterLink key={x.id} t={x} />)}</div>
        ) : (
          <p className="empty">{s.loading ? 'Loading your list…' : 'Nothing waiting.'} <Link to="/search">Find something to watch</Link></p>
        )}
      </section>

      {fromFriends.length > 0 && (
        <section>
          <h2>From your friends</h2>
          <div className="row scenes">
            {fromFriends.map((g) => { const x = byId(g.id); return x && <SceneLink key={g.id} t={x} by={g.by} /> })}
          </div>
        </section>
      )}
    </>
  )
}

interface Found { key: string; titles: Title[]; failed?: string }

/** Real results for people with an account, the samples for everyone else. */
function useFound(words: string, room: Room | undefined): { titles: Title[]; busy: boolean; failed: string; retry: () => void } {
  const { id } = useAuth()
  const [found, setFound] = useState<Found>()
  const [tries, setTries] = useState(0)
  const key = words || `room ${room}`
  useEffect(() => {
    if (!id) return
    let current = true
    const show = (f: Found) => { if (current) setFound(f) }
    // Waits for a short pause in the typing before asking.
    const timer = setTimeout(() => {
      (words ? findTitles(words) : room ? roomTitles(room) : popularTitles()).then((titles) => show({ key, titles }), (e: Error) => show({ key, titles: [], failed: e.message }))
    }, words ? 350 : 0)
    return () => { current = false; clearTimeout(timer) }
  }, [id, words, room, key, tries])
  if (!id) return { titles: titles.filter((t) => (!room || !!words || t.genres.includes(rooms[room].genre)) && `${t.title} ${t.genres.join(' ')}`.toLowerCase().includes(words.toLowerCase())), busy: false, failed: '', retry: () => {} }
  return { titles: found?.titles ?? [], busy: found?.key !== key, failed: found?.failed ?? '', retry: () => { setFound(undefined); setTries((n) => n + 1) } }
}

const sampleRooms = (Object.keys(rooms) as Room[]).filter((r) => titles.some((t) => t.genres.includes(rooms[r].genre)))

export function Search() {
  const { id } = useAuth()
  // Kept in the address, so Back returns to the same results.
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const words = q.trim()
  const room = words ? undefined : roomOf(params.get('room'))
  const [kind, setKind] = useState<'All' | Title['kind']>('All')
  const all = useFound(words, room)
  const { pool = [] } = useStore()
  // Some rooms only have movies, so there is nothing to choose there.
  const choice = !room || (all.titles.some((t) => t.kind === 'Movie') && all.titles.some((t) => t.kind === 'Series'))
  const found = all.titles.filter((t) => !choice || kind === 'All' || t.kind === kind)
  const enter = (next?: Room) => { setKind('All'); setParams(next ? { room: next } : {}); scrollTo({ top: 0 }) }
  const label = id ? 'Movie or series' : 'Title or genre'
  return (
    <>
      <Glow t={found[0]} />
      <h1>Search</h1>
      <label className="field">
        <Icon name="search" />
        <span className="sr">{label}</span>
        <input type="search" value={q} onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} placeholder={label} />
      </label>
      {!words && (room ? <RoomHead room={room} popular={pool} onLeave={() => enter()} /> : <Corridor popular={pool} only={id ? undefined : sampleRooms} onOpen={enter} />)}
      {choice && <div className="chips" role="group" aria-label="Type">
        {(['All', 'Movie', 'Series'] as const).map((k) => (
          <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{k === 'Movie' ? 'Movies' : k}</button>
        ))}
      </div>}
      {!id && <p className="empty">These are {titles.length} samples. <Link to="/join">Create an account</Link> to search every movie and series.</p>}
      {id && !words && !room && !all.failed && <h2>Popular this week</h2>}
      <p className="sr" role="status">{all.busy ? 'Searching' : `${found.length} found`}</p>
      {all.failed && !all.busy ? <p className="problem">{all.failed} <button className="quiet inline" onClick={all.retry}>Try again</button></p>
        : found.length ? <div key={room} className={`grid ${all.busy ? 'busy' : ''} ${room ? 'lit' : ''}`} style={room && { '--light': rooms[room].light } as CSSProperties}>{found.map((t) => <PosterLink key={t.id} t={t} note={id && <span><b>{t.title}</b><br />{[t.year, t.kind === 'Series' && 'Series'].filter(Boolean).join(', ')}</span>} />)}</div>
        : <p className="empty">{all.busy ? 'Searching…' : words ? `No ${kind === 'All' ? 'title' : kind.toLowerCase()} matches “${words}”.` : 'Nothing here right now.'}</p>}
    </>
  )
}

/** A title we already know, filled in with its length from TMDB when that is missing. */
function useTitle(titleId: string) {
  const { id } = useAuth()
  const [full, setFull] = useState<{ id: string; t?: Title }>()
  const known = byId(titleId)
  const missing = !!id && isReal(titleId) && !known?.minutes && !known?.seasons
  useEffect(() => {
    if (!missing) return
    let current = true
    fullTitle(titleId).then((t) => { if (current) setFull({ id: titleId, t }) }, () => { if (current) setFull({ id: titleId }) })
    return () => { current = false }
  }, [missing, titleId])
  return { t: (full?.id === titleId && full.t) || known, waiting: missing && full?.id !== titleId }
}

function Plot({ t }: { t: Title }) {
  const { hidePlots } = useStore()
  const [open, setOpen] = useState(!hidePlots)
  if (!t.overview) return <p className="overview">No description yet.</p>
  return open ? <p className="overview">{t.overview}</p> : <button className="quiet plot" onClick={() => setOpen(true)}>Show the plot</button>
}

export function TitlePage() {
  const titleId = useParams().id ?? ''
  const { t, waiting } = useTitle(titleId)
  const { id } = useAuth()
  const s = useStore()
  const go = useNavigate()
  if (!t && waiting) return <p className="empty" role="status">Opening…</p>
  if (!t && !id && isReal(titleId)) return <><h1>Log in to see this</h1><p className="empty">Movies outside the samples need an account. <Link to="/login">Log in</Link> or <Link to="/join">create one</Link>.</p></>
  if (!t) return <><h1>Not found</h1><p className="empty">That title isn't here, or the internet is gone. <Link to="/search">Search instead</Link></p></>
  const item = s.items[t.id]
  const status = item?.status
  const inGroup = id ? undefined : s.group.find((g) => g.id === t.id)
  return (
    <article className="title-page">
      <Glow t={t} />
      <div className="hero title-hero">
        <Scene t={t} />
        <button className="glass round" onClick={() => (window.history.state?.idx > 0 ? go(-1) : go('/'))} aria-label="Back"><Icon name="back" /></button>
        {inGroup && <span className="brought glass"><Avatar id={inGroup.by} />{person(inGroup.by).name} brought this</span>}
      </div>
      <div className="sheet">
        <div className="title-head">
          <Poster t={t} bare />
          <div>
            <h1>{t.title}</h1>
            <p className="meta">{facts(t)}</p>
            <p className="meta">{t.genres.join(', ')}</p>
          </div>
        </div>
        <div className="actions">
          {status !== 'watched' && (
            <button className={status ? 'btn' : 'btn main'} disabled={s.loading} onClick={() => s.setStatus(t, status ? null : 'pending')}>
              <Icon name={status ? 'check' : 'plus'} />{status ? 'On your list' : 'Add to your list'}
            </button>
          )}
          <button className={status === 'watched' ? 'btn main' : 'btn'} aria-pressed={status === 'watched'} disabled={s.loading} onClick={() => s.setStatus(t, status === 'watched' ? 'pending' : 'watched')}>
            <Icon name={status === 'watched' ? 'check' : 'eye'} />{status === 'watched' ? 'Watched' : 'Mark as watched'}
          </button>
          {id && <SuggestTonight t={t} />}
        </div>
        <Plot key={t.id} t={t} />
        {id && isReal(t.id) && <WhereToWatch id={t.id} />}
        <h2>Your rating</h2>
        <Stars value={item?.rating ?? 0} onRate={(n) => { if (!s.loading) s.rate(t, n) }} label={`Rate ${t.title}`} />
        {id ? <InGroup t={t} /> : <><h2>{groupName}</h2>
        <div className="line">
          <span className="who">{inGroup && <Avatar id={inGroup.by} />}{inGroup ? `${inGroup.by === ME ? 'You' : person(inGroup.by).name} added this to the shared list.` : 'Not on the shared list yet.'}</span>
          {(!inGroup || inGroup.by === ME) && <button className="btn" onClick={() => s.toggleGroup(t)}>{inGroup ? 'Remove' : 'Share it'}</button>}
        </div></>}
      </div>
    </article>
  )
}

/** Sharing a movie with the group that is open. */
function InGroup({ t }: { t: Title }) {
  const { group: g, groups } = useGroups()
  const { run, busy, problem } = useAct()
  if (!g) return groups?.length === 0 ? <><h2>Your group</h2><p className="empty"><Link to="/group">Start a group</Link> to share movies with friends.</p></> : null
  const it = g.shared.find((x) => x.title.id === t.id)
  return (
    <>
      <h2>{g.name}</h2>
      <div className="line">
        <span className="who">{it?.by && <Avatar id={it.by} />}{it ? `${person(it.by ?? '').name} added this to the shared list.` : 'Not on the shared list yet.'}</span>
        {(!it || it.by === ME) && <button className="btn" disabled={busy} onClick={() => run(it ? 'unshare_title' : 'share_title', it ? { g: g.id, t: t.id } : { g: g.id, t })}>{it ? 'Remove' : 'Share it'}</button>}
      </div>
      {problem && <p className="problem" role="alert">{problem}</p>}
    </>
  )
}

export function SampleGroup() {
  const s = useStore()
  const shared = s.group.map((g) => byId(g.id)).filter((t): t is Title => !!t)
  return (
    <>
      <Glow t={shared[0]} />
      <section className="hero group-hero">
        <Wall items={shared.length ? shared : titles} />
        <div className="hero-text">
          <h1>{groupName}</h1>
          <p className="who"><People ids={everyone} /><span>{names(everyone)}</span></p>
          <Link className="btn main" to="/vote">{s.vote.step === 'suggest' ? "Choose tonight's movie" : voteButton[s.vote.step]}</Link>
        </div>
      </section>
      {shared.length ? everyone.map((who) => {
        const theirs = s.group.filter((g) => g.by === who).map((g) => byId(g.id)).filter((t): t is Title => !!t)
        return theirs.length > 0 && (
          <section key={who} className="brings">
            <h2><Avatar id={who} />{person(who).name} brought</h2>
            <div className="row">
              {theirs.map((t) => <PosterLink key={t.id} t={t} note={<span><b>{t.title}</b><br />{t.genres[0]}{s.items[t.id]?.status === 'watched' && <span className="tag">, seen</span>}</span>} />)}
            </div>
          </section>
        )
      }) : <p className="empty">Nothing here yet. <Link to="/search">Add the first one</Link></p>}
    </>
  )
}

export function Me() {
  const s = useStore()
  const { id, me, email, logOut } = useAuth()
  const stars = (t: Title) => s.items[t.id]?.rating ?? 0
  const favourite = [...s.watched].sort((a, b) => stars(b) - stars(a))[0]
  return (
    <>
      <Glow t={favourite} />
      <h1>{me?.name ?? 'You'}</h1>
      {me ? (
        <div className="line account"><span className="who"><Avatar id={ME} />{email}</span><button className="btn" onClick={logOut}>Log out</button></div>
      ) : (
        <div className="actions"><Link className="btn main" to="/join">Create account</Link><Link className="btn" to="/login">Log in</Link></div>
      )}
      {id && <Friends id={id} />}
      {id && me && <section><h2>Your account</h2><AccountSettings me={me} /></section>}
      <h2>Watched</h2>
      {s.watched.length ? <div className="grid">{s.watched.map((t) => <PosterLink key={t.id} t={t} note={stars(t) ? <span className="gold" role="img" aria-label={`${stars(t)} of 5 stars`}>{'★'.repeat(stars(t))}</span> : 'Not rated'} />)}</div> : <p className="empty">{s.loading ? 'Loading your list…' : "Titles you've seen will show up here."}</p>}
      <h2>Look</h2>
      <div className="chips" role="group" aria-label="Colours">
        {(['system', 'dark', 'light'] as const).map((k) => <button key={k} aria-pressed={s.theme === k} onClick={() => s.setTheme(k)}>{{ system: 'Same as phone', dark: 'Dark', light: 'Light' }[k]}</button>)}
      </div>
      <h3>Text size</h3>
      <div className="chips sizes" role="group" aria-label="Text size">
        {(['normal', 'large', 'largest'] as const).map((k) => <button key={k} aria-pressed={s.text === k} onClick={() => s.setLook({ text: k })}><span aria-hidden="true">A</span>{{ normal: 'Normal', large: 'Large', largest: 'Largest' }[k]}</button>)}
      </div>
      <label className="line switch"><span>Hide plots<small>Descriptions stay closed until you tap them</small></span><input type="checkbox" role="switch" checked={s.hidePlots} onChange={(e) => s.setLook({ hidePlots: e.target.checked })} /></label>
      <label className="line switch"><span>Less movement<small>Nothing slides or bounces</small></span><input type="checkbox" role="switch" checked={s.calm} onChange={(e) => s.setLook({ calm: e.target.checked })} /></label>
      <label className="line switch"><span>Less transparency<small>Solid bars that are easier to read</small></span><input type="checkbox" role="switch" checked={s.solid} onChange={(e) => s.setSolid(e.target.checked)} /></label>
      <p className="empty">{id ? 'Your list and ratings are saved to your account. Only you can see them.' : `${groupName} is a sample. Without an account, your list is saved only in this browser.`}</p>
      <p className="credit"><img src="https://www.themoviedb.org/assets/v4/logos/v2/blue_square_2-d537fb228cf3ded904ef09b136fe3fec72548ebc1fea3fbbd1ad9e36364db38b.svg" alt="TMDB" />Posters and pictures come from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </>
  )
}
