import { useEffect, useState } from 'react'
import { countryName, countryTag, guessCountry } from './countries'
import { listNames } from './nightRules'
import { plainName, type Service } from './services'
import { useStore } from './store'
import { whereToWatch, type Services } from './tmdb'
import { calm, Icon } from './ui'

const ways: [keyof Omit<Services, 'link'>, string][] = [['free', 'Free'], ['stream', 'With a subscription'], ['rent', 'Rent'], ['buy', 'Buy']]

/** The services someone pays for first, then the ones around here. */
function sortFor(mine: string[], here: string) {
  const rank = (x: Service) => (mine.some((n) => plainName(n).name === x.name) ? 2 : 0) + (x.countries.includes(here) ? 1 : 0)
  return (list: Service[]) => [...list].sort((a, b) => rank(b) - rank(a))
}

/** The names on the button: the first two, then how many more. */
export function someNames(all: string[]) {
  const names = [...new Set(all)]
  return names.length < 3 ? names.join(' and ') : `${names[0]}, ${names[1]} and ${names.length - 2} more`
}

const DAY = 86_400_000
/** Out for less than three months, so a cinema may still show it. */
export function isNew(released: string | null | undefined, isMovie: boolean, now = Date.now()) {
  const age = released ? now - Date.parse(`${released}T00:00`) : NaN
  return isMovie && age >= 0 && age < 90 * DAY
}

/** A web search, so nobody has to tell us where they are. */
export const cinemaTimes = (title: string) => `https://www.google.com/search?q=${encodeURIComponent(`${title} cinema times`)}`

/** What to say when no service has it. Only what we really know. */
export function notStreaming(released: string | null | undefined, isMovie: boolean, now = Date.now()) {
  const day = released ? Date.parse(`${released}T00:00`) : NaN
  if (day > now) return `Comes out ${new Date(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.`
  if (isNew(released, isMovie, now)) return 'New, so try the cinema. No streaming service has it yet.'
  return 'No streaming service has this right now.'
}

/** The first thing on a movie's page: how to watch it, and its trailer. */
export function WatchFirst({ id, title, released, ready, trailer }: { id: string; title: string; released?: string | null; ready: boolean; trailer?: string | null }) {
  const { services: mine } = useStore()
  const [found, setFound] = useState<{ id: string; s?: Services }>()
  useEffect(() => {
    let current = true
    whereToWatch(id).then((s) => { if (current) setFound({ id, s }) }, () => { if (current) setFound({ id }) })
    return () => { current = false }
  }, [id])
  const now = found?.id === id ? found : undefined
  const sort = sortFor(mine, guessCountry())
  const watch = now?.s ? sort([...now.s.free, ...now.s.stream]) : []
  const pay = now?.s ? sort([...now.s.rent, ...now.s.buy]) : []
  const some = watch.length ? watch : pay
  const nowhere = !!now?.s && !some.length && ready
  const go = () => document.getElementById('where')?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' })
  return (
    <div className="watch-first">
      {nowhere && <><h2>Where to watch</h2><p className="status">{notStreaming(released, id.startsWith('movie-'))}</p></>}
      <div className="actions">
        {!now ? <button className="btn main" disabled>Checking where to watch…</button>
          : some.length > 0 && <button className="btn main watch" onClick={go}><Icon name="screen" /><span>{watch.length ? 'Where to watch' : 'Rent or buy'}<small>{someNames(some.map((x) => x.name))}</small></span></button>}
        {nowhere && isNew(released, id.startsWith('movie-')) && <a className="btn main" href={cinemaTimes(title)} target="_blank" rel="noreferrer" aria-label="Find a cinema on Google">Find a cinema</a>}
        {trailer && <a className="btn" href={`https://www.youtube.com/watch?v=${trailer}`} target="_blank" rel="noreferrer" aria-label="Trailer on YouTube"><Icon name="play" />Trailer</a>}
      </div>
    </div>
  )
}

/** Every service that has this title, wherever it is. The ones you have, then the ones around you, come first. */
export function WhereToWatch({ id }: { id: string }) {
  const [found, setFound] = useState<{ id: string; services?: Services; problem?: string }>()
  const [tries, setTries] = useState(0)
  useEffect(() => {
    let current = true
    whereToWatch(id).then((services) => { if (current) setFound({ id, services }) }, () => { if (current) setFound({ id, problem: "Couldn't check the services." }) })
    return () => { current = false }
  }, [id, tries])
  const now = found?.id === id ? found : undefined
  const s = now?.services
  const any = s && ways.some(([way]) => s[way].length > 0)
  // The top of the page already says that nobody has it.
  if (s && !any) return null
  return (
    <section id="where">
      <h2>Where to watch</h2>
      {!now ? <p className="empty" role="status">Checking…</p>
        : now.problem ? <p className="problem">{now.problem} <button className="quiet inline" onClick={() => { setFound(undefined); setTries((n) => n + 1) }}>Try again</button></p>
        : s && ways.map(([way, title]) => s[way].length > 0 && <Way key={way} title={title} list={s[way]} link={s.link} paid={way === 'stream'} />)}
      <p className="source">{any && 'A service may only play a movie inside the countries it is listed for. '}Streaming information comes from JustWatch.</p>
    </section>
  )
}

const FEW = 6

function Way({ title, list, link, paid }: { title: string; list: Service[]; link: string | null; paid: boolean }) {
  const { services: mine, setLook } = useStore()
  const [open, setOpen] = useState('')
  const [all, setAll] = useState(false)
  const here = guessCountry()
  // Someone may have saved the longer name before.
  const saved = (n: string) => plainName(n).name
  const has = (x: Service) => paid && mine.some((n) => saved(n) === x.name)
  // Sorted once, so nothing jumps away while you tap.
  const [sorted] = useState(() => sortFor(paid ? mine : [], here)(list))
  const chosen = sorted.find((x) => x.name === open)
  return (
    <div className="ways">
      <h3>{title}</h3>
      <ul>
        {(all ? sorted : sorted.slice(0, FEW)).map((x) => (
          <li key={x.name}>
            <button className={`service ${has(x) ? 'mine' : ''}`} aria-expanded={open === x.name} onClick={() => setOpen(open === x.name ? '' : x.name)}>
              {x.logo && <img src={`https://image.tmdb.org/t/p/w92${x.logo}`} alt="" loading="lazy" />}
              <b>{x.name}</b><small>{countryTag(x.countries, here)}</small>
              {has(x) && <Icon name="check" />}
            </button>
          </li>
        ))}
      </ul>
      {chosen && (
        <div className="places">
          <p><strong>{chosen.name}</strong> has it in</p>
          {!!chosen.through?.length && <small>Sometimes sold through {listNames(chosen.through)}</small>}
          <ul>
            {[...chosen.countries].sort((a, b) => Number(b === here) - Number(a === here) || countryName(a).localeCompare(countryName(b))).map((c) => (
              <li key={c}>{link ? <a href={`${link}?locale=${c}`} target="_blank" rel="noreferrer">{countryName(c)}</a> : countryName(c)}</li>
            ))}
          </ul>
          {paid && <button className="btn" aria-pressed={has(chosen)} onClick={() => setLook({ services: has(chosen) ? mine.filter((n) => saved(n) !== chosen.name) : [...mine, chosen.name] })}>{has(chosen) ? "I don't subscribe anymore" : 'I subscribe'}</button>}
        </div>
      )}
      {sorted.length > FEW && <button className="quiet left" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show ${sorted.length - FEW} more`}</button>}
    </div>
  )
}
