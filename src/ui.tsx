import { type CSSProperties, useEffect, useRef, useState, type ReactNode, type SyntheticEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { seatColors, useAuth, type Profile } from './auth'
import { image, look, ME, type Art, type Title } from './data'
import { Face, type FaceName } from './Face'

const paths: Record<string, string> = {
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20',
  group: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.4-3.6 3-6 6.5-6s6.100 2.400 6.500 6M16 4.500a3.300 3.300 0 0 1 0 6.200M18 14.500c2 .8 3.200 2.700 3.500 5.500',
  me: 'M12 11.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20.500c.6-4 3.500-6.500 7.500-6.500s6.900 2.500 7.500 6.500',
  back: 'M15 5l-7 7 7 7',
  plus: 'M12 5v14M5 12h14',
  eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9.300a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400z',
  screen: 'M4 5.500h16v11H4zM9 20h6',
  play: 'M8 5.500v13l10.500-6.500z',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  bell: 'M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4',
  send: 'M20 4L3.500 10.500l6.500 3 3 6.500zM20 4L10 13.500',
}

export function Icon({ name }: { name: string }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  )
}

function Shapes({ art, c }: { art: Art; c: [string, string, string] }) {
  const [, b, d] = c
  switch (art) {
    case 'sun':
      return (<><circle cx="100" cy="118" r="58" fill={b} /><path d="M0 172h200v128H0z" fill={d} /><path d="M58 172v-46h22v-22h40v22h22v46z" fill={d} /></>)
    case 'rings':
      return (<>{[92, 72, 52].map((r, i) => <circle key={r} cx="100" cy="120" r={r} fill="none" stroke={i === 1 ? d : b} strokeWidth={i === 1 ? 7 : 3} />)}<ellipse cx="100" cy="120" rx="120" ry="7" fill={b} opacity=".75" /></>)
    case 'slabs':
      return (<g transform="rotate(-24 100 120)">{[0, 1, 2, 3, 4].map((i) => <rect key={i} x={-60 + i * 66} y={-40 + i * 12} width={i % 2 ? 14 : 34} height="260" fill={i % 2 ? d : b} />)}</g>)
    case 'door':
      return (<>{[0, 1, 2, 3].map((i) => <rect key={i} x={24 + i * 21} y={28 + i * 26} width={152 - i * 42} height={214 - i * 40} fill={i % 2 ? d : b} opacity={i === 3 ? 1 : 0.35 + i * 0.2} />)}</>)
    case 'waves':
      return (<><circle cx="142" cy="72" r="27" fill={d} />{[0, 1, 2].map((i) => <path key={i} d={`M0 ${128 + i * 46}q50 -44 100 0t100 0V300H0z`} fill={i === 1 ? d : b} opacity={0.5 + i * 0.22} />)}</>)
    case 'dots':
      return (<>{Array.from({ length: 48 }, (_, i) => <circle key={i} cx={14 + (i % 6) * 34.500} cy={18 + Math.floor(i / 6) * 30} r={3 + ((i * 7) % 13)} fill={i % 5 === 0 ? d : b} opacity={0.900 - Math.floor(i / 6) * 0.090} />)}</>)
  }
}

/** True when this person or their device asks for less movement. */
export const calm = () => document.documentElement.dataset.calm === 'on' || matchMedia('(prefers-reduced-motion: reduce)').matches

const hide = (e: SyntheticEvent<HTMLImageElement>) => { e.currentTarget.hidden = true }

/** The real poster, over a drawn one that shows while it loads or if it can't. */
export function Poster({ t, bare = false, children }: { t: Title; bare?: boolean; children?: ReactNode }) {
  const { art, colors, ink } = look(t)
  return (
    <span className="poster" style={{ background: colors[0], color: ink }}>
      <svg viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><Shapes art={art} c={colors} /></svg>
      {!bare && <span className="poster-name">{t.title}</span>}
      {t.poster && <img key={t.poster} src={image(t.poster, 'w342')} srcSet={`${image(t.poster, 'w342')} 342w, ${image(t.poster, 'w500')} 500w`} sizes="(min-width: 44rem) 11rem, 32vw" alt="" loading="lazy" onError={hide} />}
      {children}
    </span>
  )
}

/** A wide still from the movie. It fades in again whenever the title changes. */
export function Scene({ t, className = '' }: { t: Title; className?: string }) {
  return (
    <div className={`scene ${className}`} aria-hidden="true">
      {t.scene && <img key={t.id} src={image(t.scene, 'w780')} srcSet={`${image(t.scene, 'w780')} 780w, ${image(t.scene, 'w1280')} 1280w`} sizes="100vw" alt="" onError={hide} />}
    </div>
  )
}

/** Soft light behind the page, taken from the movie in focus. */
export function Glow({ t }: { t: Title | undefined }) {
  return <div className="glow" aria-hidden="true">{t?.poster && <img key={t.id} src={image(t.poster, 'w342')} alt="" onError={hide} />}</div>
}

/** A leaning wall of posters that fades into the page. */
export function Wall({ items }: { items: Title[] }) {
  // Shift each row so the same poster never sits under itself.
  const wall = Array.from({ length: 18 }, (_, i) => items[(i + Math.floor(i / 6) * 2) % items.length]!)
  return <div className="wall" aria-hidden="true"><div>{wall.map((t, i) => <Poster key={i} t={t} bare />)}</div></div>
}

/** "2016, 1 h 56 min" or "2022, 2 seasons" */
export function facts(t: Title) {
  const length = t.minutes ? `${t.minutes >= 60 ? `${Math.floor(t.minutes / 60)} h ` : ''}${t.minutes % 60} min` : t.seasons ? `${t.seasons} ${t.seasons === 1 ? 'season' : 'seasons'}` : t.kind
  return [t.year, length].filter(Boolean).join(', ')
}

export function PosterLink({ t, note, big }: { t: Title; note?: ReactNode; big?: boolean }) {
  return (
    <Link className={`poster-link ${big ? 'big' : ''}`} to={`/title/${t.id}`}>
      <Poster t={t} />
      {note && <span className="poster-note">{note}</span>}
    </Link>
  )
}

/** Goes back to where they came from, or to a sensible page if they came straight here. */
export function Back({ to }: { to: string }) {
  const go = useNavigate()
  return <button className="glass round" onClick={() => (window.history.state?.idx > 0 ? go(-1) : go(to))} aria-label="Back"><Icon name="back" /></button>
}

/** A few posters held like cards, the best one in front. */
export function Fan({ items }: { items: Title[] }) {
  // The best goes in the middle, the next ones to its right and left.
  const order = items.slice(0, 5).map((t, i) => ({ t, spot: Math.ceil(i / 2) * (i % 2 ? 1 : -1), depth: 5 - i }))
  return (
    <div className="fan">
      {order.sort((a, b) => a.spot - b.spot).map(({ t, spot, depth }) => <Link key={t.id} to={`/title/${t.id}`} aria-label={t.title} style={{ '--spot': spot, zIndex: depth } as CSSProperties}><Poster t={t} bare /></Link>)}
    </div>
  )
}

/** A row that scrolls sideways: swipe it, or use the arrows with a mouse. */
export function Shelf({ className = '', label, children }: { className?: string; label?: string; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState({ left: false, right: false })
  function look() {
    const e = row.current
    // The last check can arrive just after the page has gone.
    if (!e) return
    const left = e.scrollLeft > 8
    const right = e.scrollLeft + e.clientWidth < e.scrollWidth - 8
    setMore((old) => (old.left === left && old.right === right ? old : { left, right }))
  }
  // Posters arrive later and windows change size, so it keeps checking if there is more to see.
  useEffect(look)
  useEffect(() => {
    const watch = new ResizeObserver(look)
    watch.observe(row.current!)
    return () => watch.disconnect()
  }, [])
  const move = (way: 1 | -1) => row.current!.scrollBy({ left: way * row.current!.clientWidth * 0.8, behavior: calm() ? 'auto' : 'smooth' })
  return (
    <div className="shelf">
      <div className={`row ${className}`} ref={row} onScroll={look} role={label ? 'group' : undefined} aria-label={label}>{children}</div>
      {more.left && <button className="glass before" onClick={() => move(-1)} aria-label="Show earlier ones"><Icon name="back" /></button>}
      {more.right && <button className="glass after" onClick={() => move(1)} aria-label="Show more"><Icon name="back" /></button>}
    </div>
  )
}

export function SceneLink({ t, by }: { t: Title; by: string }) {
  return (
    <Link className="scene-link" to={`/title/${t.id}`}>
      <Scene t={t} />
      <span><strong>{t.title}</strong><small><Avatar id={by} /> {person(by).name} added this</small></span>
    </Link>
  )
}

const met = new Map<string, { name: string; color: string; face?: FaceName }>()
/** Remembers people from your groups, so any page can show their name and character. */
export function meet(people: (Profile & { id: string })[]) {
  for (const p of people) met.set(p.id, { ...p, color: seatColors[p.color] })
}

export function person(id: string) {
  return id === ME ? { name: 'You', color: seatColors.amber, face: 'ghost' as FaceName } : met.get(id) ?? { name: 'Someone', color: '#8a979c', face: undefined }
}

export function Avatar({ id }: { id: string }) {
  const { me } = useAuth()
  const p = person(id)
  const { color, face } = id === ME && me ? { color: seatColors[me.color], face: me.face } : p
  return <span className="avatar" title={p.name} aria-label={p.name} role="img"><Face face={face} color={color} /></span>
}

export function People({ ids }: { ids: string[] }) {
  return <span className="people-stack">{ids.map((id) => <Avatar key={id} id={id} />)}</span>
}

export function Stars({ value, onRate, label }: { value: number; onRate: (n: number) => void; label: string }) {
  return (
    <fieldset className="stars">
      <legend className="sr">{label}</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className={n <= value ? 'on' : ''}>
          <input type="radio" name="stars" checked={n === value} onChange={() => onRate(n)} />
          <span className="sr">{n} of 5</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z" /></svg>
        </label>
      ))}
    </fieldset>
  )
}
