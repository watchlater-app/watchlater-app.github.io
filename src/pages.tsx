import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Friends } from './Friends'
import { byId, image, isReal, ME, titles, type Title } from './data'
import type { Status } from './list'
import { useAuth } from './auth'
import { BIGGEST, useStore } from './store'
import { Corridor, RoomHead, roomOf, rooms, type Room } from './Rooms'
import { AccountSettings } from './Settings'
import { Table } from './Table'
import { listNames } from './nightRules'
import { AlertOffer, Alerts } from './AlertSwitch'
import { Install } from './Install'
import { cards, useOnce, usePeople } from './people'
import { FromFriends, Postcard, Suggest, Undo, type Answered } from './Postcard'
import { aboutTitle, findTitles, popularTitles, roomTitles, type More } from './tmdb'
import { WatchFirst, WhereToWatch } from './WhereToWatch'
import { Avatar, Back, calm, facts, Glow, Icon, Poster, PosterLink, Scene, Shelf, Stars } from './ui'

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

/** What friends picked for you comes first. Otherwise Home shows popular movies, and the samples without an account. */
export function Home() {
  const s = useStore()
  const { id } = useAuth()
  const { circle, waiting } = usePeople()
  const [answered, setAnswered] = useState<Answered>()
  const gifts = cards(waiting)
  const givers = [...new Map(waiting.map((x) => [x.who.id, x.who.name])).values()]
  const items = (s.pool ?? titles).map((_, i, all) => all[(i + s.round * 5) % all.length]!).slice(0, 5)
  const { t, touched, pick } = useTurning(items, gifts.length > 0)
  const [deal] = useState(() => !sessionStorage.getItem('dealt'))
  useEffect(() => sessionStorage.setItem('dealt', '1'), [])
  const shown = gifts[0]?.title ?? t
  const giver = (x: Title) => circle?.received.find((y) => y.title.id === x.id)?.who
  return (
    <>
      <Glow t={shown} />
      <section className={`hero ${gifts.length ? 'post-hero' : 'home-hero'}`}>
        {shown && <Scene t={shown} />}
        <header><span className="brand">WatchLater</span></header>
        {gifts.length > 0 ? (
          <div className="hero-text">
            <h1>{givers.length < 3 ? listNames(givers) : 'Your friends'} picked {gifts.length === 1 ? 'this' : 'these'} for you</h1>
            <div className={`post ${gifts.length > 1 ? 'several' : ''}`}>{gifts.slice(0, SOME).map((x) => <Postcard key={x.title.id} {...x} onDone={setAnswered} />)}</div>
            {gifts.length > SOME && <Link className="btn stats-link" to="/notifications">See all {gifts.length}</Link>}
          </div>
        ) : (
          <div className="hero-text">
            <h1>What are you watching next?</h1>
            <Table className={deal ? 'deal' : ''} items={items} chosen={shown ? [shown.id] : []} by={() => []} onPick={pick} label={s.pool ? 'Popular this week' : 'Some movies to look at'} />
            {shown && <p className="who" aria-live={touched ? 'polite' : 'off'}><span>{s.pool ? 'Popular this week: ' : ''}<Link to={`/title/${shown.id}`}>{shown.title}</Link></span></p>}
            {!id ? <Link className="btn main wide" to="/join">Suggest movies to friends</Link>
              : circle && !circle.friends.length ? <Link className="btn main wide" to="/friends">Add a friend</Link>
              : <Link className="btn main wide" to="/search">Find something for a friend</Link>}
          </div>
        )}
      </section>
      <Undo answered={answered} onDone={setAnswered} />
      {id && <AlertOffer />}

      <section>
        <h2>Your list</h2>
        {s.pending.length ? (
          <><Shelf>{s.pending.slice(0, FEW).map((x) => <PosterLink key={x.id} t={x} note={giver(x) && <><Avatar id={giver(x)!.id} />From {giver(x)!.name}</>} />)}</Shelf><Link className="btn stats-link" to="/list">See all {s.pending.length} to watch</Link></>
        ) : (
          <p className="empty">{s.blank ? 'Loading your list…' : 'Nothing waiting.'} <Link to="/search">Find something to watch</Link></p>
        )}
      </section>
    </>
  )
}

/** How many posters a row shows before "See all". */
const FEW = 12
/** How many postcards Home shows at once. */
const SOME = 2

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
  const { choosingFor, choose } = usePeople()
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
      {choosingFor && <p className="choosing"><Avatar id={choosingFor.id} /><span>Finding something for <b>{choosingFor.name}</b></span><button className="light" onClick={() => choose(undefined)}>Stop</button></p>}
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
  const { waiting: gifts, answer, choosingFor } = usePeople()
  const { run, busy, problem } = useOnce()
  const [suggesting, setSuggesting] = useState(false)
  const [sent, setSent] = useState('')
  // A title saved before it had a poster or a date gets them now.
  const saved = t && s.items[t.id]
  const newer = !waiting && !s.loading && !!t && !!saved && isReal(t.id) && !!more && (['title', 'poster', 'scene', 'year', 'overview'] as const).some((k) => t[k] !== saved.title[k])
  const tried = useRef('')
  // Once per title, so a failed save isn't tried again and again.
  useEffect(() => { if (newer && tried.current !== t.id) { tried.current = t.id; s.refresh(t) } })
  if (!t && waiting) return <p className="empty" role="status">Opening…</p>
  if (!t && !id && isReal(titleId)) return <><h1>Log in to see this</h1><p className="empty">Movies outside the samples need an account. <Link to="/login">Log in</Link> or <Link to="/join">create one</Link>.</p></>
  if (!t) return <><h1>Not found</h1><p className="empty">That title isn't here, or the internet is gone. <Link to="/search">Search instead</Link></p></>
  const item = s.items[t.id]
  const status = item?.status
  // Adding or watching a movie a friend suggested also answers them.
  const asked = gifts.some((x) => x.title.id === t.id)
  // Taking back "Watched" is not an answer.
  const set = (next: Status | null) => { if (asked && next && (next === 'watched' || !status)) run(() => answer(t.id, next === 'watched' ? 'seen' : 'added')); else s.setStatus(t, next) }
  // One after the other, so the answer can't overtake the stars.
  const rate = (n: number) => { if (s.loading) return; if (asked) run(async () => { await answer(t.id, 'seen'); s.rate(t, n) }); else s.rate(t, n) }
  return (
    <article className="title-page">
      <Glow t={t} />
      <div className="hero title-hero">
        <Scene t={t} />
        <Back to="/" />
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
        <div className="actions even">
          {status !== 'watched' && (
            <button className="btn" disabled={s.loading || busy} onClick={() => set(status ? null : 'pending')}>
              <Icon name={status ? 'check' : 'plus'} />{status ? 'On your list' : 'Add to my list'}
            </button>
          )}
          <button className={status === 'watched' ? 'btn main' : 'btn'} aria-pressed={status === 'watched'} disabled={s.loading || busy} onClick={() => set(status === 'watched' ? 'pending' : 'watched')}>
            <Icon name={status === 'watched' ? 'check' : 'eye'} />{status === 'watched' ? 'Watched' : 'Seen it'}
          </button>
          {isReal(t.id) && (id ? <button className="btn all" aria-expanded={suggesting} onClick={() => { setSuggesting(!suggesting); setSent('') }}><Icon name="send" />Suggest to {choosingFor?.name ?? 'a friend'}</button> : <Link className="btn all" to="/join"><Icon name="send" />Suggest to a friend</Link>)}
        </div>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <p className="said" role="status">{sent}</p>
        {suggesting && <Suggest t={t} onSent={(said) => { setSent(said); setSuggesting(false) }} />}
        {id && <FromFriends t={t} />}
        <Plot key={t.id} t={t} />
        {more?.by.length ? <p className="meta by">{t.kind === 'Series' ? 'Created' : 'Directed'} by {listNames(more.by)}</p> : null}
        {id && isReal(t.id) && <WhereToWatch id={t.id} />}
        {more?.cast.length ? <Cast people={more.cast} /> : null}
        <h2>Your rating</h2>
        <Stars value={item?.rating ?? 0} onRate={rate} label={`Rate ${t.title}`} />
        {!!item?.rating && <button className="quiet left" onClick={() => rate(0)}>Remove rating</button>}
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

/** The Friends page. Without an account it says what friends are for. */
export function FriendsPage() {
  const { id } = useAuth()
  if (id) return <Friends />
  return (
    <>
      <h1>Friends</h1>
      <p className="empty">Suggest a movie or series to a friend and say why they'd like it. They decide. You need an account for this.</p>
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
  const { id, me, email, logOut, known } = useAuth()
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
      <section>
        <h2>Watched</h2>
        {s.watched.length ? (
          <div className="shortcuts">
            <Link className="scene-link" to="/list/watched"><Scene t={s.watched.find((t) => t.scene) ?? s.watched[0]!} /><span><b>{s.watched.length.toLocaleString('en')} {s.watched.length === 1 ? 'title' : 'titles'}</b><small>See everything you watched</small></span></Link>
            {id && favourite && <Link className="scene-link" to="/stats"><Scene t={favourite} /><span><b>Your stats</b><small>{stars(favourite) ? `Top rated: ${favourite.title}` : 'What you watched, in numbers'}</small></span></Link>}
          </div>
        ) : <p className="empty">{s.blank ? 'Loading your list…' : "Titles you've seen will show up here."}</p>}
      </section>
      {id && me && <section><h2>Your account</h2><AccountSettings key={String(known)} me={me} /></section>}
      {id && <Alerts />}
      <h2>Look</h2>
      <div className="chips" role="group" aria-label="Colours">
        {(['system', 'dark', 'light'] as const).map((k) => <button key={k} aria-pressed={s.theme === k} onClick={() => s.setTheme(k)}>{{ system: 'Same as device', dark: 'Dark', light: 'Light' }[k]}</button>)}
      </div>
      <TextSize />
      <label className="line switch"><span>Hide plots<small>Descriptions stay closed until you open them</small></span><input type="checkbox" role="switch" checked={s.hidePlots} onChange={(e) => s.setLook({ hidePlots: e.target.checked })} /></label>
      <label className="line switch"><span>Less movement<small>Nothing slides or bounces</small></span><input type="checkbox" role="switch" checked={s.calm} onChange={(e) => s.setLook({ calm: e.target.checked })} /></label>
      <label className="line switch"><span>Less transparency<small>Solid bars that are easier to read</small></span><input type="checkbox" role="switch" checked={s.solid} onChange={(e) => s.setSolid(e.target.checked)} /></label>
      <Install />
      <p className="empty">{id ? 'Only you can see your list and ratings. A friend only sees if you added or watched something they suggested, and your stats if you open them.' : 'Without an account, your list is saved only in this browser.'}</p>
      <p className="credit"><img src="https://www.themoviedb.org/assets/v4/logos/v2/blue_square_2-d537fb228cf3ded904ef09b136fe3fec72548ebc1fea3fbbd1ad9e36364db38b.svg" alt="TMDB" />Posters and pictures come from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </>
  )
}
