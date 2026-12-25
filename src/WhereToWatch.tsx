import { useEffect, useState } from 'react'
import { countryName, countryTag, guessCountry } from './countries'
import { useStore } from './store'
import { whereToWatch, type Service, type Services } from './tmdb'
import { Icon } from './ui'

const ways: [keyof Omit<Services, 'link'>, string][] = [['free', 'Free'], ['stream', 'With a subscription'], ['rent', 'Rent'], ['buy', 'Buy']]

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
  return (
    <section>
      <h2>Where to watch</h2>
      {!now ? <p className="empty" role="status">Checking…</p>
        : now.problem ? <p className="problem">{now.problem} <button className="quiet inline" onClick={() => { setFound(undefined); setTries((n) => n + 1) }}>Try again</button></p>
        : any ? ways.map(([way, title]) => s[way].length > 0 && <Way key={way} title={title} list={s[way]} link={s.link} paid={way === 'stream'} />)
        : <p className="empty">No streaming service has this right now.</p>}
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
  const has = (x: Service) => paid && mine.includes(x.name)
  // Sorted once, so nothing jumps away while you tap.
  const [sorted] = useState(() => {
    const rank = (x: Service) => (has(x) ? 2 : 0) + (x.countries.includes(here) ? 1 : 0)
    return [...list].sort((a, b) => rank(b) - rank(a))
  })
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
          <ul>
            {[...chosen.countries].sort((a, b) => Number(b === here) - Number(a === here) || countryName(a).localeCompare(countryName(b))).map((c) => (
              <li key={c}>{link ? <a href={`${link}?locale=${c}`} target="_blank" rel="noreferrer">{countryName(c)}</a> : countryName(c)}</li>
            ))}
          </ul>
          {paid && <button className="btn" aria-pressed={has(chosen)} onClick={() => setLook({ services: has(chosen) ? mine.filter((n) => n !== chosen.name) : [...mine, chosen.name] })}>{has(chosen) ? "I don't subscribe anymore" : 'I subscribe'}</button>}
        </div>
      )}
      {sorted.length > FEW && <button className="quiet left" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show ${sorted.length - FEW} more`}</button>}
    </div>
  )
}
