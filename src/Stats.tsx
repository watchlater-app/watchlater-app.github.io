import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { remember, type Title } from './data'
import { useOnce, usePeople } from './people'
import { supabase } from './supabase'
import { Back, Fan, Glow, Scene } from './ui'

interface Numbers { open: boolean; movies: number; series: number; top: { title: Title; rating: number }[] }
const count = (n: number, one: string, more: string) => <span><strong>{n.toLocaleString('en')}</strong>{n === 1 ? one : more}</span>

/** What someone has watched, in numbers. Yours, or a friend's if they opened it. */
export function StatsPage({ me }: { me: string }) {
  const { id = me } = useParams()
  const mine = id === me
  const { circle } = usePeople()
  const { run, busy, problem } = useOnce()
  const name = circle?.friends.find((p) => p.id === id)?.name ?? 'Your friend'
  // Undefined while loading, null if there is nothing to show.
  const [stats, setStats] = useState<Numbers | null>()
  const [failed, setFailed] = useState(false)

  const load = useCallback(async () => {
    setFailed(false)
    const { data, error } = await supabase.rpc('stats_of', { person: id })
    if (error) return setFailed(true)
    remember(data?.top.map((x: Numbers['top'][number]) => x.title) ?? [])
    setStats(data)
  }, [id])
  useEffect(() => { setStats(undefined); load() }, [load])

  const share = (open: boolean) => run(async () => {
    const { error } = await supabase.from('profiles').update({ stats_open: open }).eq('id', me)
    if (error) throw new Error("That wasn't saved. Check your internet and try again.")
    setStats((old) => old && { ...old, open })
  })

  const front = stats?.top.find((x) => x.title.scene)?.title
  return (
    <>
      <Glow t={front} />
      <section className={`hero stats-hero ${front ? '' : 'bare'}`}>
        {front && <Scene t={front} />}
        <Back to={mine ? '/me' : `/friends/${id}`} />
        <div className="hero-text">
          <h1>{mine ? 'Your stats' : `${name}'s stats`}</h1>
          {stats && <p className="numbers">{count(stats.movies, 'movie watched', 'movies watched')}{count(stats.series, 'series watched', 'series watched')}</p>}
          {stats && stats.top.length > 2 && <Fan items={stats.top.map((x) => x.title)} />}
        </div>
      </section>
      {failed && <p className="problem">Couldn't load this. <button className="quiet inline" onClick={load}>Try again</button></p>}
      {stats === undefined && !failed && <p className="empty" role="status">Loading…</p>}
      {stats === null && <p className="empty">{name} keeps their stats private. <Link to="/friends">Back to friends</Link></p>}
      {stats && (
        <>
          <h2>Top rated</h2>
          {stats.top.length
            ? <ol className="ranking">{stats.top.map(({ title, rating }) => <li key={title.id}><Link to={`/title/${title.id}`}><b>{title.title}</b><span className="gold" role="img" aria-label={`${rating} of 5 stars`}>{'★'.repeat(rating)}</span></Link></li>)}</ol>
            : <p className="empty">{mine ? 'Give stars to something you watched and it shows up here.' : 'Nothing rated yet.'}</p>}
          {mine && <label className="line switch"><span>Friends can see this page<small>{stats.open ? 'Your friends can see these numbers and your top rated titles' : 'Only you can see it now'}</small></span><input type="checkbox" role="switch" checked={stats.open} disabled={busy} onChange={(e) => share(e.target.checked)} /></label>}
          {problem && <p className="problem" role="alert">{problem}</p>}
        </>
      )}
    </>
  )
}
