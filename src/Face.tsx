import { useId } from 'react'

const INK = '#10242b'
const IVORY = '#f4e9d0'

const head = <circle cx="16" cy="14.5" r="5.5" fill={INK} />

/** The back row: each friend seen from behind, dark against the light of the screen. Drawn on a 32 by 32 grid. */
const figures = {
  beanie: <>{head}<circle cx="16" cy="5.2" r="2.2" fill={IVORY} /><path d="M9.7 11.2C9.7 7.9 12.5 6.3 16 6.3s6.3 1.6 6.3 4.9z" fill={IVORY} /><rect x="8.8" y="12.3" width="14.4" height="3.3" rx="1.5" fill={IVORY} /><path d="M9.5 11.7h13" stroke={INK} strokeWidth="1.2" /></>,
  headphones: <>{head}<path d="M9 15.5V13.5a7 7 0 0 1 14 0v2" fill="none" stroke={IVORY} strokeWidth="2" /><rect x="7" y="12.8" width="3.8" height="6.2" rx="1.9" fill={IVORY} /><rect x="21.2" y="12.8" width="3.8" height="6.2" rx="1.9" fill={IVORY} /></>,
  crown: <>{head}<path d="M9.7 12.5L8.7 5.2l4 3L16 3.8l3.3 4.4 4-3-1 7.3z" fill={IVORY} stroke={IVORY} strokeWidth="1" strokeLinejoin="round" /></>,
  hat: <>{head}<path d="M10.7 12.5c0-5.5 1.8-7.5 5.3-7.5s5.3 2 5.3 7.5z" fill={IVORY} /><path d="M10.7 10.3h10.6v2H10.7z" fill={INK} /><ellipse cx="16" cy="13" rx="10.5" ry="2" fill={IVORY} /></>,
  curls: <><path d="M16 5.2a4 4 0 0 1 5.3 1.9 4 4 0 0 1 3 5 4 4 0 0 1-.7 5.9 4 4 0 0 1-4.6 3.2h-6a4 4 0 0 1-4.6-3.2 4 4 0 0 1-.7-5.9 4 4 0 0 1 3-5A4 4 0 0 1 16 5.2z" fill={INK} /><path d="M8.6 12.6c4.8-2.6 10-2.6 14.8 0" fill="none" stroke={IVORY} strokeWidth="2.2" strokeLinecap="round" /></>,
  bun: <>{head}<circle cx="16" cy="6.3" r="3.4" fill={INK} /><path d="M13.4 9.3h5.2" stroke={IVORY} strokeWidth="2" strokeLinecap="round" /></>,
  scarf: <><path d="M16 5.5c4.7 0 7.4 3.3 7.4 7.7 0 2.5-.4 4-1 5.3 2.2.9 3.7 2.7 4.6 5.5H5c.9-2.8 2.4-4.6 4.6-5.5-.6-1.3-1-2.8-1-5.3 0-4.4 2.7-7.7 7.4-7.7z" fill={IVORY} /><path d="M9.8 18.5c3.5 2.3 8.9 2.3 12.4 0" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" /></>,
  cat: <><path d="M9 4.8l4.7 3.5a9.5 9.5 0 0 1 4.6 0L23 4.8c.7 2.5.7 4.4.4 6.3.4 1 .6 2 .6 3 0 4-3.4 6.4-8 6.4s-8-2.4-8-6.4c0-1 .2-2 .6-3-.3-1.9-.3-3.8.4-6.3z" fill={INK} /><path d="M11.2 20.8h9.6" stroke={IVORY} strokeWidth="2.2" strokeLinecap="round" /></>,
  ghost: <><path d="M16 5.5c4.5 0 7.2 3.3 7.2 8V23.5H8.8V13.5c0-4.7 2.7-8 7.2-8z" fill={IVORY} /><ellipse cx="13.3" cy="13.3" rx="1.4" ry="2" fill={INK} /><ellipse cx="18.7" cy="13.3" rx="1.4" ry="2" fill={INK} /></>,
  moon: <path d="M18.8 5.3a8.3 8.3 0 1 0 5 12.2 7 7 0 0 1-5-12.2z" fill={IVORY} />,
  popcorn: <><circle cx="11.5" cy="9.5" r="2.9" fill={IVORY} /><circle cx="16" cy="7.5" r="3.3" fill={IVORY} /><circle cx="20.5" cy="9.5" r="2.9" fill={IVORY} /><path d="M8.8 11h14.4l-1.4 12H10.2z" fill={INK} /><path d="M12.9 11h2l.2 12h-1.4zM17.1 11h2l-.8 12h-1.4z" fill={IVORY} /></>,
  moth: <><path d="M13.5 12C9.5 7.5 4.5 9 5.2 13.2c.5 3.3 3.8 4.6 7.3 4.3zM18.5 12c4-4.5 9-3 8.3 1.2-.5 3.3-3.8 4.6-7.3 4.3z" fill={IVORY} /><path d="M14.5 9.5C14 7 12.8 5.7 11 5.2M17.5 9.5c.5-2.5 1.7-3.8 3.5-4.3" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" /><ellipse cx="16" cy="14.5" rx="3.3" ry="5.8" fill={INK} /></>,
}

export type FaceName = keyof typeof figures
export const faces = Object.keys(figures) as FaceName[]
/** These fill the seat themselves, without shoulders. */
const whole = new Set<FaceName>(['ghost', 'moon', 'popcorn', 'moth'])

/** Without a face it is an empty chair. */
export function Face({ face, color }: { face?: FaceName; color: string }) {
  const id = useId()
  return (
    <svg className="face" viewBox="0 0 32 32" aria-hidden="true">
      <clipPath id={id}><circle cx="16" cy="16" r="16" /></clipPath>
      <g clipPath={`url(#${id})`}>
        <path className="screen" d="M0 0h32v32H0z" style={{ fill: color }} />
        {face && <g className="sitter">
          {!whole.has(face) && <path d="M6 28c0-5.5 4-8 10-8s10 2.5 10 8z" fill={INK} />}
          {figures[face]}
        </g>}
        <path className="chair" d="M4 34v-6.5a4 4 0 0 1 4-4h16a4 4 0 0 1 4 4V34z" style={{ fill: `color-mix(in srgb, ${color} 45%, #0b181d)` }} />
      </g>
    </svg>
  )
}
