import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useNavigation } from 'react-router'
import { weeks } from '../content/roadmap.ts'
import { countDone, useProgress } from '../lib/progress.ts'

const Search = lazy(() => import('./Search.tsx'))

const nav = [
  { to: '/roadmap', label: 'Roadmap' },
  { to: '/modules', label: 'Modules' },
  { to: '/projects', label: 'Projects' },
  { to: '/resources', label: 'Resources' },
  { to: '/interview', label: 'Interview' },
  { to: '/career', label: 'Career' },
  { to: '/docs', label: 'Docs' },
]

const taskIds = weeks.flatMap((w) => w.tasks.map((t) => t.id))

function ThemeToggle() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
  )
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('disha:theme', theme)
    } catch {
      // ignore
    }
  }, [theme])
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <button type="button" className="icon-btn" onClick={() => setTheme(next)} aria-label={`Switch to ${next} theme`} title={`Switch to ${next} theme`}>
      {theme === 'dark' ? (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
      ) : (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
      )}
    </button>
  )
}

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const navigation = useNavigation()
  const p = useProgress()
  const done = countDone(p, taskIds)
  const pct = Math.round((done / taskIds.length) * 100)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement))) {
        e.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="brand" onClick={() => setMenuOpen(false)}>
            <span className="brand-mark" lang="mr" aria-hidden="true">
              दिशा
            </span>
            <span className="brand-name">Disha</span>
            <span className="brand-sub">Frontend to FDE</span>
          </Link>
          <nav className={`nav ${menuOpen ? 'is-open' : ''}`} id="site-nav" aria-label="Main" onClick={() => setMenuOpen(false)}>
            {nav.map((item) => (
              <NavLink key={item.to} to={item.to} className={({ isActive }) => (isActive ? 'active' : undefined)}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="topbar-tools">
            <button type="button" className="search-btn" onClick={() => setSearchOpen(true)} title="Search the course (press /)">
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
              <span className="search-label">Search</span>
              <kbd aria-hidden="true">/</kbd>
            </button>
            <Link to="/progress" className="progress-chip" title="Your progress">
              <span className="progress-ring" style={{ ['--p' as string]: `${pct}` }} aria-hidden="true" />
              <span>
                <span className="sr-only">Progress: </span>
                {pct}%
              </span>
            </Link>
            <ThemeToggle />
            <button
              type="button"
              className="icon-btn menu-btn"
              aria-expanded={menuOpen}
              aria-controls="site-nav"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMenuOpen((o) => !o)}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                {menuOpen ? (
                  <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                ) : (
                  <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                )}
              </svg>
            </button>
          </div>
        </div>
        <div className={`route-bar ${navigation.state !== 'idle' ? 'is-loading' : ''}`} aria-hidden="true" />
      </header>
      <main id="main" tabIndex={-1}>
        <Suspense fallback={<p className="loading">Loading…</p>}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="footer">
        <div className="footer-inner">
          <p>
            <strong>Disha</strong> is a free, self-paced path from senior frontend developer to Forward Deployed Engineer. Every link
            goes to a free resource. Your progress is saved only in this browser.
          </p>
          <nav aria-label="Footer" className="footer-nav">
            <Link to="/role">The FDE role</Link>
            <Link to="/companies">Companies</Link>
            <Link to="/progress">Progress and backup</Link>
            <a href="https://github.com/chinmay465/Portfolio/tree/main/disha-fde-course" target="_blank" rel="noopener noreferrer">
              Source on GitHub
            </a>
          </nav>
          <p className="muted small">Research checked on 21 December 2026. Job posts and links change: confirm details on the source page.</p>
        </div>
      </footer>
      {searchOpen && (
        <Suspense fallback={null}>
          <Search onClose={() => setSearchOpen(false)} />
        </Suspense>
      )}
      <ScrollRestoration getKey={(location) => location.pathname} />
    </>
  )
}
