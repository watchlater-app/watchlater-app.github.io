import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import '@fontsource-variable/bricolage-grotesque/opsz.css'
import '@fontsource-variable/source-sans-3/wght.css'
import './styles.css'
import { AuthProvider, useAuth } from './auth'
import { Forgot, Join, Login, Welcome } from './Door'
import { GroupsProvider, recent, useGroups } from './groups'
import { afterDoor, Invite, NewGroup, PastNight, RealGroup } from './GroupPages'
import { NightPage } from './NightPage'
import { Home, Me, NoGroup, Search, TitlePage } from './pages'
import { StoreProvider, useStore } from './store'
import { Icon } from './ui'

const nav = [['/', 'home', 'Home'], ['/search', 'search', 'Search'], ['/group', 'group', 'Group'], ['/me', 'me', 'You']] as const

function App() {
  const { pathname } = useLocation()
  const { ready, me, guest } = useAuth()
  const { group } = useGroups()
  const { trouble, loading, reload } = useStore()
  // The bottom bar makes room for the vote button.
  const voting = pathname === '/vote' && (!!group?.tonight || !recent(group?.past[0]))
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  if (!ready) return null
  if (!me && (!guest || /^\/(join|login|forgot|invite)/.test(pathname))) {
    return (
      <main>
        <Routes>
          <Route path="/join" element={<Join />} />
          <Route path="/login" element={<Login />} />
          <Route path="/forgot" element={<Forgot />} />
          <Route path="/invite/:code" element={<Invite />} />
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
          <Route path="/group" element={me ? <RealGroup /> : <NoGroup />} />
          {me && <Route path="/group/new" element={<NewGroup />} />}
          {me && <Route path="/night/:id" element={<PastNight />} />}
          {me && <Route path="/invite/:code" element={<Invite />} />}
          {me && <Route path="/vote" element={<NightPage />} />}
          <Route path="/me" element={<Me />} />
          <Route path="/title/:id" element={<TitlePage />} />
          {/* Logging in lands here first, so an invite someone opened is not forgotten. */}
          {['/join', '/login', '/forgot'].map((path) => <Route key={path} path={path} element={<Navigate to={afterDoor()} replace />} />)}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {trouble && <p className="problem toast" role="alert">{trouble} {loading && <button className="quiet inline" onClick={reload}>Try again</button>}</p>}
      {!voting && <><div className="fade" /><nav className="tabs glass" aria-label="Main">
        {nav.map(([to, icon, label]) => <NavLink key={to} to={to} end={to === '/'}><Icon name={icon} />{label}</NavLink>)}
      </nav></>}
    </>
  )
}

// Another site could put this page inside its own and trick people into pressing things. There it only shows a link.
const inside = window.top !== window.self
createRoot(document.getElementById('root')!).render(
  inside ? <p className="empty"><a href={window.location.href} target="_blank" rel="noreferrer">Open WatchLater</a></p>
    : <StrictMode><HashRouter><AuthProvider><StoreProvider><GroupsProvider><App /></GroupsProvider></StoreProvider></AuthProvider></HashRouter></StrictMode>,
)
