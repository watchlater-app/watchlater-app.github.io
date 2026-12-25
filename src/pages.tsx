import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { byId, friends, groupName, ME, titles, type Title } from './data'
import { useStore } from './store'
import { Avatar, Icon, person, Poster, PosterLink, Stars } from './ui'

const known = (ids: string[]) => ids.map(byId).filter((t): t is Title => !!t)

export function Home() {
  const s = useStore()
  const fan = known(s.vote.winner ? [s.vote.winner] : ['whiplash', 'spirited-away', 'budapest'])
  const waiting = titles.filter((t) => s.status[t.id] === 'pending')
  const fromFriends = s.group.filter((g) => g.by !== ME && !s.status[g.id])
  const line = {
    suggest: 'Amina, Kenji and Sara have picked theirs. Your turn.',
    cut: 'Everyone has suggested. Cross one out.',
    vote: 'The list is short enough. Vote.',
    result: `Tonight it's ${byId(s.vote.winner ?? '')?.title ?? 'decided'}.`,
  }[s.vote.step]

  return (
    <>
      <h1 className="brand">WatchLater</h1>
      <section className="tonight" aria-labelledby="tonight">
        <div className={`fan fan-${fan.length}`} aria-hidden="true">{fan.map((t) => <Poster key={t.id} t={t} />)}</div>
        <div className="tonight-text">
          <h2 id="tonight">What are we watching tonight?</h2>
          <p>{line}</p>
          <Link className="btn main" to="/vote">{s.vote.step === 'result' ? 'See the result' : 'Join the vote'}</Link>
        </div>
      </section>

      <section>
        <h2>Your list</h2>
        {waiting.length ? (
          <div className="row">{waiting.map((t) => <PosterLink key={t.id} t={t} />)}</div>
        ) : (
          <p className="empty">Nothing waiting. <Link to="/search">Find something to watch</Link></p>
        )}
      </section>

      {fromFriends.length > 0 && (
        <section>
          <h2>Your friends added</h2>
          <div className="row">
            {fromFriends.map((g) => {
              const t = byId(g.id)
              return t && <PosterLink key={g.id} t={t} note={<><Avatar id={g.by} /> {person(g.by).name}</>} />
            })}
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
      <div className="hero"><Poster t={t} bare />
        <button className="glass round" onClick={() => (window.history.state?.idx > 0 ? go(-1) : go('/'))} aria-label="Back"><Icon name="back" /></button>
      </div>
      <div className="sheet">
        <h1>{t.title}</h1>
        <p className="meta">{[t.year, t.kind, t.minutes && `${Math.floor(t.minutes / 60)} h ${t.minutes % 60} min`, ...t.genres].filter(Boolean).join(', ')}</p>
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
          <span>{inGroup ? `${inGroup.by === ME ? 'You' : person(inGroup.by).name} added this to the shared list.` : 'Not on the shared list yet.'}</span>
          {(!inGroup || inGroup.by === ME) && <button className="btn" onClick={() => s.toggleGroup(t.id)}>{inGroup ? 'Remove' : 'Share it'}</button>}
        </div>
      </div>
    </article>
  )
}

export function Group() {
  const s = useStore()
  return (
    <>
      <h1>{groupName}</h1>
      <div className="people">{[ME, ...friends.map((f) => f.id)].map((id) => <span key={id}><Avatar id={id} />{person(id).name}</span>)}</div>
      <Link className="btn main wide" to="/vote">Choose tonight's movie</Link>
      <h2>Shared list</h2>
      {s.group.length ? (
        <ul className="list">
          {s.group.map((g) => {
            const t = byId(g.id)
            return t && (
              <li key={g.id}><Link to={`/title/${t.id}`}>
                <Poster t={t} bare />
                <span><strong>{t.title}</strong><small>{t.year}, {t.genres.join(', ')}</small><small>{person(g.by).name} added this</small></span>
                {s.status[t.id] === 'watched' && <span className="tag">Seen</span>}
              </Link></li>
            )
          })}
        </ul>
      ) : <p className="empty">Nothing here yet. <Link to="/search">Add the first one</Link></p>}
    </>
  )
}

export function Me() {
  const s = useStore()
  const watched = titles.filter((t) => s.status[t.id] === 'watched')
  return (
    <>
      <h1>You</h1>
      <h2>Watched</h2>
      {watched.length ? <div className="grid">{watched.map((t) => <PosterLink key={t.id} t={t} note={s.ratings[t.id] ? `${s.ratings[t.id]} of 5 stars` : 'Not rated'} />)}</div> : <p className="empty">Titles you've seen will show up here.</p>}
      <h2>Look</h2>
      <div className="chips" role="group" aria-label="Colours">
        {(['system', 'dark', 'light'] as const).map((k) => <button key={k} aria-pressed={s.theme === k} onClick={() => s.setTheme(k)}>{{ system: 'Same as phone', dark: 'Dark', light: 'Light' }[k]}</button>)}
      </div>
      <label className="line switch"><span>Less transparency<small>Solid bars that are easier to read</small></span><input type="checkbox" role="switch" checked={s.solid} onChange={(e) => s.setSolid(e.target.checked)} /></label>
      <p className="empty">This is a design preview with sample movies and friends. What you change is saved only in this browser.</p>
    </>
  )
}
