import { StrictMode, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import '@fontsource-variable/bricolage-grotesque/opsz.css'
import '@fontsource-variable/source-sans-3/wght.css'
import './styles.css'
import { AuthProvider, useAuth } from './auth'
import { Broken } from './Broken'
import { Forgot, Join, Login, Welcome } from './Door'
import { FriendPage } from './FriendPage'
import { FriendsPage, Home, Me, Search, TitlePage } from './pages'
import { Library } from './Library'
import { Bell, Notifications } from './Notifications'
import { PeopleProvider, usePeople } from './people'
import { StatsPage } from './Stats'
import { StoreProvider, useStore } from './store'
import { Icon } from './ui'

/** Pages that belong to a tab without being under its address. */
const under = (pathname: string) => (pathname === '/list' ? '/' : /^\/(list|stats$)/.test(pathname) ? '/me' : pathname.startsWith('/stats/') ? '/friends' : '')
const nav = [['/', 'home', 'Home'], ['/search', 'search', 'Search'], ['/friends', 'group', 'Friends'], ['/me', 'me', 'You']] as const

/** Names each page in the browser, and moves keyboards and screen readers to it. */
function usePageName(pathname: string) {
  const first = useRef(true)
  useEffect(() => {
    const tell = () => {
      const h1 = document.querySelector<HTMLElement>('main h1')
      if (!h1) return false
      document.title = pathname === '/' ? 'WatchLater' : `${h1.innerText} | WatchLater`
      if (!first.current) { h1.tabIndex = -1; h1.focus({ preventScroll: true }) }
      first.current = false
      return true
    }
    if (tell()) return
    // Some pages load first.
    const watch = new MutationObserver(() => { if (tell()) watch.disconnect() })
    watch.observe(document.body, { childList: true, subtree: true })
    return () => watch.disconnect()
  }, [pathname])
}

function App() {
  const { pathname } = useLocation()
  const { ready, me, id, guest, cut } = useAuth()
  const { trouble, loading, reload } = useStore()
  /** People waiting for a yes or no. The number stays until each is answered. */
  const asking = usePeople().circle?.requests.length ?? 0
  useEffect(() => {
    // At once: a page that is still loading would stop a slow scroll halfway.
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])
  usePageName(pathname)
  if (cut) return <main className="broken" role="alert"><h1>Can't connect</h1><p>You're still logged in, and nothing is lost. Check your internet.</p><button className="btn main" onClick={() => window.location.reload()}>Try again</button></main>
  if (!ready) return <p className="opening" role="status">Opening WatchLater…</p>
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
      {id && nav.some(([to]) => to === pathname) && <Bell />}
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<Search />} />
          <Route path="/friends" element={<FriendsPage />} />
          {id && <Route path="/friends/:id" element={<FriendPage />} />}
          <Route path="/me" element={<Me />} />
          {id && <Route path="/notifications" element={<Notifications />} />}
          <Route path="/list/:which?" element={<Library />} />
          {id && <Route path="/stats/:id?" element={<StatsPage me={id} />} />}
          <Route path="/title/:id" element={<TitlePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {trouble && <p className="problem toast" role="alert">{trouble} {loading && <button className="quiet inline" onClick={reload}>Try again</button>}</p>}
      <div className="fade" /><nav className="tabs glass" aria-label="Main">
        {nav.map(([to, icon, label]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive || under(pathname) === to ? 'active' : '')}><Icon name={icon} />{label}{to === '/friends' && asking > 0 && <span className="badge"><span aria-hidden="true">{asking > 99 ? '99+' : asking}</span><span className="sr">{asking === 1 ? '1 friend request' : `${asking} friend requests`}</span></span>}</NavLink>)}
      </nav>
    </>
  )
}

// Another site could put this page inside its own and trick people into pressing things. There it only shows a link.
const inside = window.top !== window.self
createRoot(document.getElementById('root')!).render(
  inside ? <p className="empty"><a href={window.location.href} target="_blank" rel="noreferrer">Open WatchLater</a></p>
    : <StrictMode><Broken><HashRouter><AuthProvider><StoreProvider><PeopleProvider><App /></PeopleProvider></StoreProvider></AuthProvider></HashRouter></Broken></StrictMode>,
)
