import { useEffect, useState } from 'react'
import { countryName } from './countries'
import { Country } from './Settings'
import { useStore } from './store'
import { whereToWatch, type Service, type Services } from './tmdb'

const ways: [keyof Omit<Services, 'link'>, string][] = [['free', 'Free'], ['stream', 'With a subscription'], ['rent', 'Rent'], ['buy', 'Buy']]

/** The services that have this title in your country. */
export function WhereToWatch({ id }: { id: string }) {
  const { country } = useStore()
  const [found, setFound] = useState<{ key: string; services?: Services | null; problem?: string }>()
  const [tries, setTries] = useState(0)
  const key = `${id} ${country}`
  useEffect(() => {
    let current = true
    whereToWatch(id, country).then((services) => { if (current) setFound({ key, services }) }, () => { if (current) setFound({ key, problem: "Couldn't check the services." }) })
    return () => { current = false }
  }, [id, country, key, tries])
  const now = found?.key === key ? found : undefined
  const s = now?.services
  const any = s && ways.some(([way]) => s[way].length > 0)
  return (
    <section>
      <h2>Where to watch</h2>
      <Country label="In" />
      {!now ? <p className="empty" role="status">Checking…</p>
        : now.problem ? <p className="problem">{now.problem} <button className="quiet inline" onClick={() => { setFound(undefined); setTries((n) => n + 1) }}>Try again</button></p>
        : any ? ways.map(([way, title]) => s[way].length > 0 && <div key={way} className="ways"><h3>{title}</h3><ul>{s[way].map((x) => <Logo key={x.name} s={x} />)}</ul></div>)
        : <p className="empty">No service in {countryName(country)} has this right now.</p>}
      {any && s.link && <p className="empty"><a href={s.link} target="_blank" rel="noreferrer">Open the links on TMDB</a></p>}
      <p className="source">Streaming information comes from JustWatch.</p>
    </section>
  )
}

function Logo({ s }: { s: Service }) {
  return <li>{s.logo && <img src={`https://image.tmdb.org/t/p/w92${s.logo}`} alt="" loading="lazy" />}{s.name}</li>
}
