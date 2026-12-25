import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigationType, useParams, useSearchParams } from 'react-router-dom'
import type { Title } from './data'
import { useStore } from './store'
import { Back, Glow, Icon, PosterLink, Scene } from './ui'

const PAGE = 60
type Sort = 'newest' | 'title' | 'stars'

/** Accents and capitals don't matter, so "amelie" finds "Amélie". */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function arrange(all: Title[], { words = '', kind = '', sort = 'newest' as Sort, stars = (_: Title): number => 0 }) {
  const wanted = plain(words.trim())
  const found = all.filter((t) => (!kind || t.kind === kind) && plain(t.title).includes(wanted))
  if (sort === 'title') return found.sort((a, b) => a.title.localeCompare(b.title, 'en', { numeric: true }))
  return sort === 'stars' ? found.sort((a, b) => stars(b) - stars(a)) : found
}

/** Where someone was before they opened a title, so Back returns there. */
let place = { at: '', shown: PAGE, y: 0 }

/** Everything someone wants to watch, or has watched. Made for hundreds of titles. */
export function Library() {
  const s = useStore()
  const watched = useParams().which === 'watched'
  // Kept in the address, so Back returns to the same view.
  const [params, setParams] = useSearchParams()
  const [words, kind, sort] = [params.get('q') ?? '', params.get('type') ?? '', (params.get('sort') ?? 'newest') as Sort]
  const all = watched ? s.watched : s.pending
  const stars = (t: Title) => s.items[t.id]?.rating ?? 0
  const found = arrange(all, { words, kind, sort, stars })
  // Your newest favourite opens the page. The big five-star posters only suit the order in which you watched them.
  const front = (watched && all.find((t) => stars(t) === 5 && t.scene)) || all.find((t) => t.scene)
  const best = all.filter((t) => stars(t) === 5).length
  const mixed = watched && sort === 'newest'
  const at = `${watched}?${params}`
  const back = useNavigationType() === 'POP' && place.at === at
  const [open, setOpen] = useState({ at, shown: back ? place.shown : PAGE })
  // Another search or order starts at the top again.
  const shown = open.at === at ? open.shown : PAGE
  const end = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => { if (back) requestAnimationFrame(() => scrollTo({ top: place.y, behavior: 'instant' })) }, [])
  useEffect(() => {
    if (shown >= found.length) return
    const watch = new IntersectionObserver(([e]) => { if (e!.isIntersecting) setOpen({ at, shown: shown + PAGE }) }, { rootMargin: '1200px' })
    watch.observe(end.current!)
    return () => watch.disconnect()
  }, [at, shown, found.length])

  function set(name: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next, { replace: true })
  }
  const amount = found.length === all.length ? `${all.length}` : `${found.length} of ${all.length}`

  return (
    <>
      <Glow t={front} />
      <section className={`hero list-hero ${front ? '' : 'bare'}`}>
        {front && <Scene t={front} />}
        <Back to="/" />
        <div className="hero-text">
          <h1>{watched ? 'Watched' : 'To watch'}</h1>
          {all.length > 0 && <p className="numbers"><span><strong>{all.length.toLocaleString('en')}</strong>{all.length === 1 ? 'title' : 'titles'}{watched && best > 0 && `, ${best.toLocaleString('en')} with five stars`}</span></p>}
          <nav className="chips" aria-label="Your lists">
            <NavLink to="/list" end>To watch</NavLink>
            <NavLink to="/list/watched">Watched</NavLink>
          </nav>
        </div>
      </section>
      {all.length > 0 && (
        <div className="tools glass">
          <label className="field"><Icon name="search" /><span className="sr">Find a title in this list</span><input type="search" value={words} onChange={(e) => set('q', e.target.value)} placeholder="Find a title" /></label>
          <label className="field"><span className="sr">Show</span><select value={kind} onChange={(e) => set('type', e.target.value)}><option value="">Everything</option><option value="Movie">Movies</option><option value="Series">Series</option></select></label>
          <label className="field"><span className="sr">Order</span><select value={sort} onChange={(e) => set('sort', e.target.value === 'newest' ? '' : e.target.value)}><option value="newest">Newest first</option><option value="title">A to Z</option>{watched && <option value="stars">Most stars</option>}</select></label>
        </div>
      )}
      <p className="sr" role="status">{amount} titles</p>
      {found.length ? (
        <div className={`grid ${mixed ? 'mixed' : ''}`} onClickCapture={() => { place = { at, shown, y: scrollY } }}>
          {found.slice(0, shown).map((t) => <PosterLink key={t.id} t={t} big={mixed && stars(t) === 5} note={<span><b className="two-lines">{t.title}</b>{stars(t) > 0 && <span className="gold" role="img" aria-label={`${stars(t)} of 5 stars`}>{'★'.repeat(stars(t))}</span>}</span>} />)}
        </div>
      ) : (
        <p className="empty">{s.blank ? 'Loading your list…' : all.length ? 'Nothing here matches that.' : watched ? "Press Seen it on a title and it's kept here." : <>Nothing waiting. <Link to="/search">Find something to watch</Link></>}</p>
      )}
      <div ref={end} />
    </>
  )
}
