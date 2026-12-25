import { useEffect, useState, type CSSProperties } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Friends } from './Friends'
import { byId, image, isReal, ME, titles, type Title } from './data'
import { useAuth } from './auth'
import { BIGGEST, useStore } from './store'
import { Corridor, RoomHead, roomOf, rooms, type Room } from './Rooms'
import { AccountSettings } from './Settings'
import { Table } from './Table'
import { useAct, useGroups, recent } from './groups'
import { nightAction } from './GroupPages'
import { listNames, standing } from './nightRules'
import { NightTicket, SuggestTonight } from './NightPage'
import { aboutTitle, findTitles, popularTitles, roomTitles, type More } from './tmdb'
import { WatchFirst, WhereToWatch } from './WhereToWatch'
import { Avatar, calm, facts, Glow, Icon, People, person, Poster, PosterLink, Scene, SceneLink, Shelf, Stars } from './ui'

const names = (ids: string[]) => listNames(ids.map((id) => person(id).name))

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

/** Tonight's real table, or something to start one with. Without an account it shows the sample movies. */
export function Home() {
  const s = useStore()
  const { id } = useAuth()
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
              <Table className={deal ? 'deal' : ''} items={items} chosen={shown ? [shown.id] : []} by={by} onPick={pick} label={from === 'popular' ? (id ? 'Popular this week' : 'Some movies to look at') : from === 'shared' ? 'From your shared list' : 'Suggested for tonight'} />
              {shown && <p className="who" aria-live={touched ? 'polite' : 'off'}><People ids={fans} /><span>{fans.length ? `${names(fans)} ${from === 'tonight' ? 'suggested' : 'shared'} ` : s.pool ? 'Popular this week: ' : ''}<Link to={`/title/${shown.id}`}>{shown.title}</Link></span></p>}
            </>
          )}
          {loading ? <span className="btn main wide" aria-disabled="true">Opening your group…</span> : <Link className="btn main wide" to={!id ? '/join' : g ? '/vote' : '/group'}>{g ? nightAction(g) : !id || groups ? 'Start a group with friends' : 'Open your groups'}</Link>}
        </div>
      </section>

      <section>
        <h2>Your list</h2>
        {s.pending.length ? (
          <Shelf>{s.pending.map((x) => <PosterLink key={x.id} t={x} />)}</Shelf>
        ) : (
          <p className="empty">{s.loading ? 'Loading your list…' : 'Nothing waiting.'} <Link to="/search">Find something to watch</Link></p>
        )}
      </section>
      {fromFriends.length > 0 && (
        <section>
          <h2>From your friends</h2>
          <Shelf className="scenes">{fromFriends.slice(0, 12).map((x) => <SceneLink key={x.title.id} t={x.title} by={x.by!} />)}</Shelf>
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

const Name = ({ t }: { t: Title }) => <span><b className="two-lines">{t.title}</b>{[t.year, t.kind === 'Series' && 'Series'].filter(Boolean).join(', ')}</span>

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
  const choice = !!words || !!room && (all.titles.some((t) => t.kind === 'Movie') && all.titles.some((t) => t.kind === 'Series'))
  const found = all.titles.filter((t) => !choice || kind === 'All' || t.kind === kind)
  // The ones kept from last time show straight away, while newer ones load.
  const popular = id && !words && !room && !all.failed ? (all.titles.length && !all.busy ? all.titles : pool) : []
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
      {popular.length > 0 && (['Movie', 'Series'] as const).map((k) => {
        const some = popular.filter((t) => t.kind === k)
        return some.length > 0 && <section key={k} className="popular"><h2>Popular {k === 'Movie' ? 'movies' : 'series'} this week</h2><Shelf>{some.map((t) => <PosterLink key={t.id} t={t} note={<Name t={t} />} />)}</Shelf></section>
      })}
      {!words && (room ? <RoomHead room={room} popular={pool} onLeave={() => enter()} /> : <Corridor popular={pool} only={id ? undefined : sampleRooms} onOpen={enter} />)}
      {choice && <div className="chips" role="group" aria-label="Type">
        {(['All', 'Movie', 'Series'] as const).map((k) => (
          <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{k === 'Movie' ? 'Movies' : k}</button>
        ))}
      </div>}
      {!id && <p className="empty">These are {titles.length} samples. <Link to="/join">Create an account</Link> to search every movie and series.</p>}
      <p className="sr" role="status">{all.busy ? 'Searching' : `${found.length} found`}</p>
      {all.failed && !all.busy ? <p className="problem">{all.failed} <button className="quiet inline" onClick={all.retry}>Try again</button></p>
        : popular.length ? null
        : found.length ? <div key={room} className={`grid ${all.busy ? 'busy' : ''} ${room ? 'lit' : ''}`} style={room && { '--light': rooms[room].light } as CSSProperties}>{found.map((t) => <PosterLink key={t.id} t={t} note={id && <Name t={t} />} />)}</div>
        : <p className="empty">{all.busy ? 'Searching…' : words ? `No ${kind === 'All' ? 'title' : kind.toLowerCase()} matches “${words}”.` : 'Nothing here right now.'}</p>}
    </>
  )
}

/** A title we already know, filled in from TMDB with its length, the people in it and its trailer. */
function useTitle(titleId: string) {
  const { id } = useAuth()
  const [full, setFull] = useState<{ id: string; t?: Title; more?: More }>()
  const known = byId(titleId)
  const ask = !!id && isReal(titleId)
  useEffect(() => {
    if (!ask) return
    let current = true
    aboutTitle(titleId).then((x) => { if (current) setFull({ id: titleId, ...x }) }, () => { if (current) setFull({ id: titleId }) })
    return () => { current = false }
  }, [ask, titleId])
  const now = full?.id === titleId ? full : undefined
  return { t: now?.t ?? known, more: now?.more, waiting: ask && !now }
}

function Plot({ t }: { t: Title }) {
  const { hidePlots } = useStore()
  const [open, setOpen] = useState(!hidePlots)
  if (!t.overview) return <p className="overview">No description yet.</p>
  return open ? <p className="overview">{t.overview}</p> : <button className="quiet plot" onClick={() => setOpen(true)}>Show the plot</button>
}

export function TitlePage() {
  const titleId = useParams().id ?? ''
  const { t, more, waiting } = useTitle(titleId)
  const { id } = useAuth()
  const s = useStore()
  const go = useNavigate()
  if (!t && waiting) return <p className="empty" role="status">Opening…</p>
  if (!t && !id && isReal(titleId)) return <><h1>Log in to see this</h1><p className="empty">Movies outside the samples need an account. <Link to="/login">Log in</Link> or <Link to="/join">create one</Link>.</p></>
  if (!t) return <><h1>Not found</h1><p className="empty">That title isn't here, or the internet is gone. <Link to="/search">Search instead</Link></p></>
  const item = s.items[t.id]
  const status = item?.status
  return (
    <article className="title-page">
      <Glow t={t} />
      <div className="hero title-hero">
        <Scene t={t} />
        <button className="glass round" onClick={() => (window.history.state?.idx > 0 ? go(-1) : go('/'))} aria-label="Back"><Icon name="back" /></button>
      </div>
      <div className="sheet">
        <div className="title-head">
          <Poster t={t} bare />
          <div>
            <h1>{t.title}</h1>
            <p className="meta">{facts(t)}</p>
            <p className="meta">{t.genres.join(', ')}</p>
            {more?.score && <p className="meta">{more.score} of 10 on TMDB</p>}
          </div>
        </div>
        {id && isReal(t.id) && <WatchFirst id={t.id} title={t.title} released={more?.released} ready={!waiting} trailer={more?.trailer} />}
        <div className="actions">
          {status !== 'watched' && (
            <button className="btn" disabled={s.loading} onClick={() => s.setStatus(t, status ? null : 'pending')}>
              <Icon name={status ? 'check' : 'plus'} />{status ? 'On your list' : 'Add to list'}
            </button>
          )}
          <button className={status === 'watched' ? 'btn main' : 'btn'} aria-pressed={status === 'watched'} disabled={s.loading} onClick={() => s.setStatus(t, status === 'watched' ? 'pending' : 'watched')}>
            <Icon name={status === 'watched' ? 'check' : 'eye'} />{status === 'watched' ? 'Watched' : 'Mark as watched'}
          </button>
          {id && <SuggestTonight t={t} />}
        </div>
        <Plot key={t.id} t={t} />
        {more?.by.length ? <p className="meta by">{t.kind === 'Series' ? 'Created' : 'Directed'} by {listNames(more.by)}</p> : null}
        {id && isReal(t.id) && <WhereToWatch id={t.id} />}
        {more?.cast.length ? <Cast people={more.cast} /> : null}
        <h2>Your rating</h2>
        <Stars value={item?.rating ?? 0} onRate={(n) => { if (!s.loading) s.rate(t, n) }} label={`Rate ${t.title}`} />
        {id && <InGroup t={t} />}
      </div>
    </article>
  )
}

function Cast({ people }: { people: More['cast'] }) {
  return (
    <section className="cast">
      <h2>Cast</h2>
      <Shelf>
        {people.map((p) => (
          <div key={p.name + p.role}>
            <span className="photo" aria-hidden="true">{p.name[0]}{p.photo && <img src={image(p.photo, 'w185')} alt="" loading="lazy" onError={(e) => { e.currentTarget.hidden = true }} />}</span>
            <b className="two-lines">{p.name}</b><small className="two-lines">{p.role}</small>
          </div>
        ))}
      </Shelf>
    </section>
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

/** The Group page for someone without an account. */
export function NoGroup() {
  return (
    <>
      <h1>Watch with friends</h1>
      <p className="empty">Start a group, send your friends the link, and choose movies together. You need an account for this.</p>
      <div className="actions"><Link className="btn main" to="/join">Create account</Link><Link className="btn" to="/login">Log in</Link></div>
    </>
  )
}

/** The whole page grows while you drag. The slider stays where it is, though everything above it grows too. */
function TextSize() {
  const s = useStore()
  function resize(slider: HTMLInputElement) {
    const text = Number(slider.value) / 100
    const top = slider.getBoundingClientRect().top
    document.documentElement.style.setProperty('--type', String(text))
    window.scrollBy({ top: slider.getBoundingClientRect().top - top, behavior: 'instant' })
    s.setLook({ text })
  }
  const percent = Math.round(s.text * 100)
  return (
    <div className="text-size">
      <label htmlFor="text-size">Text size <output htmlFor="text-size">{percent === 100 ? 'Normal' : `${percent}%`}</output></label>
      <div>
        <span aria-hidden="true">A</span>
        <input id="text-size" type="range" min={100} max={BIGGEST * 100} step={5} value={percent} aria-valuetext={`${percent}%`}
          onChange={(e) => resize(e.target)} />
        <span aria-hidden="true">A</span>
      </div>
    </div>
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
        {(['system', 'dark', 'light'] as const).map((k) => <button key={k} aria-pressed={s.theme === k} onClick={() => s.setTheme(k)}>{{ system: 'Same as device', dark: 'Dark', light: 'Light' }[k]}</button>)}
      </div>
      <TextSize />
      <label className="line switch"><span>Hide plots<small>Descriptions stay closed until you open them</small></span><input type="checkbox" role="switch" checked={s.hidePlots} onChange={(e) => s.setLook({ hidePlots: e.target.checked })} /></label>
      <label className="line switch"><span>Less movement<small>Nothing slides or bounces</small></span><input type="checkbox" role="switch" checked={s.calm} onChange={(e) => s.setLook({ calm: e.target.checked })} /></label>
      <label className="line switch"><span>Less transparency<small>Solid bars that are easier to read</small></span><input type="checkbox" role="switch" checked={s.solid} onChange={(e) => s.setSolid(e.target.checked)} /></label>
      <p className="empty">{id ? 'Your list and ratings are saved to your account. Only you can see them.' : 'Without an account, your list is saved only in this browser.'}</p>
      <p className="credit"><img src="https://www.themoviedb.org/assets/v4/logos/v2/blue_square_2-d537fb228cf3ded904ef09b136fe3fec72548ebc1fea3fbbd1ad9e36364db38b.svg" alt="TMDB" />Posters and pictures come from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </>
  )
}
