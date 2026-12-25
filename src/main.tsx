import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import '@fontsource-variable/manrope'
import './styles.css'
import { Group, Home, Me, Search, TitlePage } from './pages'
import { StoreProvider, useStore } from './store'
import { Icon } from './ui'
import { VotePage } from './VotePage'

const nav = [['/', 'home', 'Home'], ['/search', 'search', 'Search'], ['/group', 'group', 'Group'], ['/me', 'me', 'You']] as const

function App() {
  const { pathname } = useLocation()
  const voting = useStore().vote.step !== 'result' && pathname === '/vote'
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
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
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      {!voting && <nav className="tabs glass" aria-label="Main">
        {nav.map(([to, icon, label]) => <NavLink key={to} to={to} end={to === '/'}><Icon name={icon} />{label}</NavLink>)}
      </nav>}
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><HashRouter><StoreProvider><App /></StoreProvider></HashRouter></StrictMode>,
)
