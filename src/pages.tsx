import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Friends } from './Friends'
import { byId, friends, groupName, ME, titles, type Title } from './data'
import { useAuth } from './auth'
import { useStore } from './store'
import { Table } from './Table'
import { Ticket } from './Ticket'
import { candidates } from './vote'
import { Avatar, Glow, Icon, People, person, Poster, PosterLink, Scene, SceneLink, Stars, Wall } from './ui'

const everyone = [ME, ...friends.map((f) => f.id)]

function names(ids: string[]) {
  const n = ids.map((id) => person(id).name)
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n.at(-1)}` : n[0]
}

const voteButton = { suggest: 'Join the vote', cut: 'Finish your vote', vote: 'Finish your vote', result: "See tonight's ticket" }

export function Home() {
  const s = useStore()
  const suggested = candidates(s.picks).map(byId).filter((t): t is Title => !!t)
  const suggestedBy = (id: string) => friends.filter((f) => s.picks[f.id]!.includes(id)).map((f) => f.id)
  const [at, setAt] = useState(0)
  const [touched, setTouched] = useState(false)
  // The posters are dealt onto the table once per visit, not every time Home opens.
  const [deal] = useState(() => !sessionStorage.getItem('dealt'))
  useEffect(() => sessionStorage.setItem('dealt', '1'), [])
  const winner = byId(s.vote.winner ?? '')
  const t = winner ?? suggested[at % suggested.length]!
  // The background moves on by itself until someone picks a poster.
  const still = touched || !!winner || matchMedia('(prefers-reduced-motion: reduce)').matches
  useEffect(() => {
    if (still) return
    const timer = setInterval(() => { if (!document.hidden) setAt((n) => n + 1) }, 6000)
    return () => clearInterval(timer)
  }, [still])
  const fans = suggestedBy(t.id)
  const waiting = titles.filter((x) => s.status[x.id] === 'pending')
  const fromFriends = s.group.filter((g) => g.by !== ME && !s.status[g.id])

  return (
    <>
      <Glow t={t} />
      <section className="hero home-hero">
        <Scene t={t} />
        <header><span className="brand">WatchLater</span><Link className="club glass" to="/group"><People ids={everyone} />{groupName}</Link></header>
        <div className="hero-text">
          <h1>{winner ? 'Tonight is decided' : 'What are we watching tonight?'}</h1>
          {winner ? <Ticket t={winner} vote={s.vote} /> : (
            <>
              <Table className={deal ? 'deal' : ''} items={suggested} chosen={[t.id]} by={suggestedBy} onPick={(x) => { setTouched(true); setAt(suggested.indexOf(x)) }} label="Suggested for tonight" />
              <p className="who" aria-live={touched ? 'polite' : 'off'}><People ids={fans} /><span>{names(fans)} picked <Link to={`/title/${t.id}`}>{t.title}</Link></span></p>
            </>
          )}
          <Link className="btn main wide" to="/vote">{voteButton[s.vote.step]}</Link>
        </div>
      </section>

      <section>
        <h2>Your list</h2>
        {waiting.length ? (
          <div className="row">{waiting.map((x) => <PosterLink key={x.id} t={x} />)}</div>
        ) : (
          <p className="empty">Nothing waiting. <Link to="/search">Find something to watch</Link></p>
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

export function Search() {
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<'All' | Title['kind']>('All')
  const found = titles.filter((t) => (kind === 'All' || t.kind === kind) && `${t.title} ${t.genres.join(' ')}`.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <>
      <Glow t={found[0]} />
      <h1>Search</h1>
      <label className="field">
        <Icon name="search" />
        <span className="sr">Title or genre</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title or genre" />
      </label>
      <div className="chips" role="group" aria-label="Type">
        {(['All', 'Movie', 'Series'] as const).map((k) => (
          <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{k === 'Movie' ? 'Movies' : k}</button>
        ))}
      </div>
      <p className="sr" role="status">{found.length} found</p>
      {found.length ? <div className="grid">{found.map((t) => <PosterLink key={t.id} t={t} />)}</div> : <p className="empty">No title matches “{q}”. This preview only has {titles.length} sample titles.</p>}
    </>
  )
}

export function TitlePage() {
  const t = byId(useParams().id ?? '')
  const s = useStore()
  const go = useNavigate()
  if (!t) return <><h1>Not found</h1><p className="empty">That title isn't here. <Link to="/search">Search instead</Link></p></>
  const status = s.status[t.id]
  const inGroup = s.group.find((g) => g.id === t.id)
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
            <p className="meta">{[t.year, t.minutes ? `${Math.floor(t.minutes / 60)} h ${t.minutes % 60} min` : t.kind].join(', ')}</p>
            <p className="meta">{t.genres.join(', ')}</p>
          </div>
        </div>
        <div className="actions">
          {status !== 'watched' && (
            <button className={status ? 'btn' : 'btn main'} onClick={() => s.setStatus(t.id, status ? null : 'pending')}>
              <Icon name={status ? 'check' : 'plus'} />{status ? 'On your list' : 'Add to your list'}
            </button>
          )}
          <button className={status === 'watched' ? 'btn main' : 'btn'} aria-pressed={status === 'watched'} onClick={() => s.setStatus(t.id, status === 'watched' ? 'pending' : 'watched')}>
            <Icon name={status === 'watched' ? 'check' : 'eye'} />{status === 'watched' ? 'Watched' : 'Mark as watched'}
          </button>
        </div>
        <p className="overview">{t.overview}</p>
        <h2>Your rating</h2>
        <Stars value={s.ratings[t.id] ?? 0} onRate={(n) => s.rate(t.id, n)} label={`Rate ${t.title}`} />
        <h2>{groupName}</h2>
        <div className="line">
          <span className="who">{inGroup && <Avatar id={inGroup.by} />}{inGroup ? `${inGroup.by === ME ? 'You' : person(inGroup.by).name} added this to the shared list.` : 'Not on the shared list yet.'}</span>
          {(!inGroup || inGroup.by === ME) && <button className="btn" onClick={() => s.toggleGroup(t.id)}>{inGroup ? 'Remove' : 'Share it'}</button>}
        </div>
      </div>
    </article>
  )
}

export function Group() {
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
              {theirs.map((t) => <PosterLink key={t.id} t={t} note={<span><b>{t.title}</b><br />{t.genres[0]}{s.status[t.id] === 'watched' && <span className="tag">, seen</span>}</span>} />)}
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
  const watched = titles.filter((t) => s.status[t.id] === 'watched')
  const favourite = [...watched].sort((a, b) => (s.ratings[b.id] ?? 0) - (s.ratings[a.id] ?? 0))[0]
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
      <h2>Watched</h2>
      {watched.length ? <div className="grid">{watched.map((t) => <PosterLink key={t.id} t={t} note={s.ratings[t.id] ? <span className="gold" role="img" aria-label={`${s.ratings[t.id]} of 5 stars`}>{'★'.repeat(s.ratings[t.id]!)}</span> : 'Not rated'} />)}</div> : <p className="empty">Titles you've seen will show up here.</p>}
      <h2>Look</h2>
      <div className="chips" role="group" aria-label="Colours">
        {(['system', 'dark', 'light'] as const).map((k) => <button key={k} aria-pressed={s.theme === k} onClick={() => s.setTheme(k)}>{{ system: 'Same as phone', dark: 'Dark', light: 'Light' }[k]}</button>)}
      </div>
      <label className="line switch"><span>Less transparency<small>Solid bars that are easier to read</small></span><input type="checkbox" role="switch" checked={s.solid} onChange={(e) => s.setSolid(e.target.checked)} /></label>
      <p className="empty">The movies and the people in {groupName} are still samples. Your list is saved only in this browser for now.</p>
      <p className="credit"><img src="https://www.themoviedb.org/assets/v4/logos/v2/blue_square_2-d537fb228cf3ded904ef09b136fe3fec72548ebc1fea3fbbd1ad9e36364db38b.svg" alt="TMDB" />Posters and pictures come from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </>
  )
}
