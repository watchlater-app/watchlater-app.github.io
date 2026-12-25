import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'

/** Chrome and Edge offer this when they can install the app with one press. Other browsers never do. */
interface Offer extends Event { prompt: () => Promise<unknown> }
let offer: Offer | undefined
const listeners = new Set<() => void>()
const change = (next?: Offer) => { offer = next; listeners.forEach((f) => f()) }
// It can arrive before anything is on the screen, so this listens from the start.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); change(e as Offer) })
  window.addEventListener('appinstalled', () => change())
}
const listen = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }

/** How to put WatchLater on a home screen or desktop. Gone once it is opened from there. */
export function Install() {
  const ready = useSyncExternalStore(listen, () => offer)
  const [open] = useState(() => matchMedia('(display-mode: standalone)').matches)
  // Someone who asked how to do this lands right on it.
  const wanted = !!useLocation().state?.install
  const box = useRef<HTMLDetailsElement>(null)
  useEffect(() => { if (wanted) requestAnimationFrame(() => box.current?.scrollIntoView({ block: 'center', behavior: 'instant' })) }, [wanted])
  if (open) return null
  return (
    <details ref={box} className="manage install" open={wanted}>
      <summary>Get WatchLater as an app</summary>
      <p>It gets its own icon and opens without the browser around it.</p>
      {ready ? (
        // An offer works once. The browser makes a new one if they change their mind.
        <button className="btn main" onClick={() => { ready.prompt().catch(() => {}); change() }}>Install</button>
      ) : (
        <dl>
          <dt>iPhone or iPad</dt><dd>Open this page in Safari. Press Share, then Add to Home Screen.</dd>
          <dt>Android</dt><dd>Open this page in Chrome. Press the three dots, then Add to Home screen.</dd>
          <dt>Windows</dt><dd>In Chrome, press the three dots, then Cast, save and share, then Install page as app. In Edge, press the three dots, then Apps, then Install this site as an app.</dd>
          <dt>Mac</dt><dd>In Safari, choose File at the top of the screen, then Add to Dock.</dd>
        </dl>
      )}
    </details>
  )
}
