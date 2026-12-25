import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import '@fontsource-variable/bricolage-grotesque/opsz.css'
import '@fontsource-variable/source-sans-3/wght.css'
import './styles.css'
import { AuthProvider, useAuth } from './auth'
import { Join, Login, Welcome } from './Door'
import { Group, Home, Me, Search, TitlePage } from './pages'
import { StoreProvider, useStore } from './store'
import { Icon } from './ui'
import { VotePage } from './VotePage'

const nav = [['/', 'home', 'Home'], ['/search', 'search', 'Search'], ['/group', 'group', 'Group'], ['/me', 'me', 'You']] as const

function App() {
  const { pathname } = useLocation()
  const { ready, me, guest } = useAuth()
  const { vote, trouble, loading, reload } = useStore()
  const voting = vote.step !== 'result' && pathname === '/vote'
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  if (!ready) return null
  if (!me && (!guest || pathname === '/join' || pathname === '/login')) {
    return (
      <main>
        <Routes>
          <Route path="/join" element={<Join />} />
          <Route path="/login" element={<Login />} />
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
          <Route path="/group" element={<Group />} />
          <Route path="/vote" element={<VotePage />} />
          <Route path="/me" element={<Me />} />
          <Route path="/title/:id" element={<TitlePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {trouble && <p className="problem toast" role="alert">{trouble} {loading && <button className="quiet inline" onClick={reload}>Try again</button>}</p>}
      {!voting && <nav className="tabs glass" aria-label="Main">
        {nav.map(([to, icon, label]) => <NavLink key={to} to={to} end={to === '/'}><Icon name={icon} />{label}</NavLink>)}
      </nav>}
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><HashRouter><AuthProvider><StoreProvider><App /></StoreProvider></AuthProvider></HashRouter></StrictMode>,
)
