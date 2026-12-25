import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import '@fontsource-variable/bricolage-grotesque/opsz.css'
import '@fontsource-variable/source-sans-3/wght.css'
import './styles.css'
import { AuthProvider, useAuth } from './auth'
import { Forgot, Join, Login, Welcome } from './Door'
import { FriendsPage, Home, Me, Search, TitlePage } from './pages'
import { Library } from './Library'
import { PeopleProvider, usePeople } from './people'
import { StatsPage } from './Stats'
import { StoreProvider, useStore } from './store'
import { Icon } from './ui'

const nav = [['/', 'home', 'Home'], ['/search', 'search', 'Search'], ['/friends', 'group', 'Friends'], ['/me', 'me', 'You']] as const

function App() {
  const { pathname } = useLocation()
  const { ready, me, id, guest } = useAuth()
  const asking = usePeople().circle?.requests.length ?? 0
  const { trouble, loading, reload } = useStore()
  useEffect(() => {
    // At once: a page that is still loading would stop a slow scroll halfway.
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])
  if (!ready) return null
  if (!me && (!guest || /^\/(join|login|forgot)/.test(pathname))) {
    return (
      <main>
        <Routes>
          <Route path="/join" element={<Join />} />
          <Route path="/login" element={<Login />} />
          <Route path="/forgot" element={<Forgot />} />
          <Route path="*" element={<Welcome />} />
        </Routes>
      </main>
    )
  }
  return (
    <>
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<Search />} />
          <Route path="/friends" element={<FriendsPage />} />
          <Route path="/me" element={<Me />} />
          <Route path="/list/:which?" element={<Library />} />
          {id && <Route path="/stats/:id?" element={<StatsPage me={id} />} />}
          <Route path="/title/:id" element={<TitlePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {trouble && <p className="problem toast" role="alert">{trouble} {loading && <button className="quiet inline" onClick={reload}>Try again</button>}</p>}
      <div className="fade" /><nav className="tabs glass" aria-label="Main">
        {nav.map(([to, icon, label]) => <NavLink key={to} to={to} end={to === '/'}><Icon name={icon} />{label}{to === '/friends' && asking > 0 && <span className="badge"><span className="sr">, </span>{asking}<span className="sr"> waiting for an answer</span></span>}</NavLink>)}
      </nav>
    </>
  )
}

// Another site could put this page inside its own and trick people into pressing things. There it only shows a link.
const inside = window.top !== window.self
createRoot(document.getElementById('root')!).render(
  inside ? <p className="empty"><a href={window.location.href} target="_blank" rel="noreferrer">Open WatchLater</a></p>
    : <StrictMode><HashRouter><AuthProvider><StoreProvider><PeopleProvider><App /></PeopleProvider></StoreProvider></AuthProvider></HashRouter></StrictMode>,
)
