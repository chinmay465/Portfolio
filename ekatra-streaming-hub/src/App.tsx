import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { DEMO_CATALOG } from './data/catalog.ts'
import { PROVIDER_BY_ID, tintStyle } from './data/providers.ts'
import { FeedSkeleton } from './components/FeedSkeleton.tsx'
import { Modal } from './components/Modal.tsx'
import { Onboarding } from './components/Onboarding.tsx'
import { Settings } from './components/Settings.tsx'
import { TitleCard } from './components/TitleCard.tsx'
import { TitleSheet } from './components/TitleSheet.tsx'
import { cleanLibrary, cleanServices, cleanSignals, isBoolean, isSource, isTheme } from './lib/guards.ts'
import { matchHistory, readNetflixHistory } from './lib/netflixHistory.ts'
import { plural, watchedNote } from './lib/reason.ts'
import { recommend, similarTo, type Filter } from './lib/recommend.ts'
import { useStoredState, whole } from './lib/storage.ts'
import { applyReaction } from './lib/signals.ts'
import { normalize } from './lib/text.ts'
import { loadPool, mergeTitles, searchTitles, TmdbError } from './lib/tmdb.ts'
import { EMPTY_SIGNALS, type ProviderId, type Reaction, type Signals, type Source, type Title } from './types.ts'

type View = 'home' | 'watchlist' | 'liked' | 'history'

const CHIPS: { label: string; filter: Filter }[] = [
  { label: 'All', filter: {} },
  { label: 'Series', filter: { kind: 'series' } },
  { label: 'Films', filter: { kind: 'film' } },
  ...(['Crime', 'Thriller', 'Comedy', 'Drama', 'Sci-Fi', 'Action', 'Fantasy', 'Mystery', 'History', 'Family'] as const).map(
    (genre) => ({ label: genre, filter: { genre } }),
  ),
]

/**
 * Widths where "Search every service" doesn't fit the header field: phones, and the band just
 * above 640px where the source pill squeezes it. The field keeps its full accessible name.
 */
const NARROW_SEARCH = '(max-width: 480px), (min-width: 641px) and (max-width: 720px)'

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window.matchMedia !== 'function') return () => {}
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    () => typeof window.matchMedia === 'function' && window.matchMedia(query).matches,
    () => false,
  )
}

export default function App() {
  const [theme, setTheme] = useStoredState<'dark' | 'light'>('ekatra:theme', 'dark', whole(isTheme))
  const [services, setServices] = useStoredState<ProviderId[]>('ekatra:services', [], cleanServices)
  const [onboarded, setOnboarded] = useStoredState('ekatra:onboarded', false, whole(isBoolean))
  const [signals, setSignals] = useStoredState<Signals>('ekatra:signals', EMPTY_SIGNALS, cleanSignals)
  const [library, setLibrary] = useStoredState<Record<string, Title>>('ekatra:library', {}, cleanLibrary)
  const [source, setSource] = useStoredState<Source>('ekatra:source', { mode: 'demo' }, whole(isSource))
  const narrowSearch = useMediaQuery(NARROW_SEARCH)

  const [live, setLive] = useState<{ sig: string; titles: Title[] } | null>(null)
  const [liveError, setLiveError] = useState<{ sig: string; message: string; badKey: boolean } | null>(null)
  const [view, setView] = useState<View>('home')
  const [chip, setChip] = useState(0)
  const [only, setOnly] = useState<ProviderId | null>(null)
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<{ q: string; titles: Title[]; failed?: boolean } | null>(null)
  const [open, setOpen] = useState<Title | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  /** Bumped by "Try again" to reload the live catalog with the same key and services. */
  const [attempt, setAttempt] = useState(0)
  /** Bumped by "Try again" under a failed search to run the same search again. */
  const [searchAttempt, setSearchAttempt] = useState(0)
  const searchRef = useRef<HTMLInputElement>(null)

  const tmdbKey = source.mode === 'tmdb' ? source.key : undefined
  const prefix = tmdbKey ? 'tmdb:' : 'demo:'
  const liveSig = `${tmdbKey}|${[...services].sort().join(',')}|${attempt}`

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
      const el = e.target instanceof HTMLElement ? e.target : null
      // Leave "/" alone while typing, and inside a dialog (the search behind it can't take focus).
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable || el.closest('dialog'))) return
      e.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(id)
  }, [toast])

  // Live catalog: reload when the key or the chosen services change, or on "Try again".
  useEffect(() => {
    if (!tmdbKey) return
    let cancelled = false
    const sig = `${tmdbKey}|${[...services].sort().join(',')}|${attempt}`
    loadPool(tmdbKey, services)
      .then((titles) => !cancelled && setLive({ sig, titles }))
      .catch(
        (e: Error) =>
          !cancelled && setLiveError({ sig, message: e.message, badKey: e instanceof TmdbError && e.status === 401 }),
      )
    return () => {
      cancelled = true
    }
  }, [tmdbKey, services, attempt])

  const liveReady = live?.sig === liveSig
  const error = tmdbKey && liveError?.sig === liveSig ? liveError : null
  const loading = Boolean(tmdbKey) && !liveReady && !error

  const pool = useMemo(() => {
    const base = tmdbKey ? (liveReady ? live!.titles : []) : DEMO_CATALOG
    const saved = Object.values(library).filter((t) => t.id.startsWith(prefix))
    return mergeTitles([...base, ...saved])
  }, [tmdbKey, liveReady, live, library, prefix])

  const byId = useMemo(() => new Map(pool.map((t) => [t.id, t])), [pool])

  // Search: local for the demo, TMDB for live (debounced).
  const q = query.trim()
  useEffect(() => {
    if (!tmdbKey || q.length < 2) return
    let cancelled = false
    const id = setTimeout(() => {
      searchTitles(tmdbKey, q)
        .then((titles) => !cancelled && setHits({ q, titles }))
        .catch(() => !cancelled && setHits({ q, titles: [], failed: true }))
    }, 350)
    return () => {
      cancelled = true
      clearTimeout(id)
    }
  }, [q, tmdbKey, searchAttempt])

  // Live search is in flight from the first keystroke past one letter until results for this exact query arrive.
  const searching = Boolean(tmdbKey) && q.length >= 2 && hits?.q !== q
  const searchResults = useMemo(() => {
    if (!q) return null
    if (tmdbKey) return hits?.q === q ? hits.titles : []
    const n = normalize(q)
    return pool.filter(
      (t) =>
        normalize(t.name).includes(n) ||
        t.genres.some((g) => normalize(g) === n) ||
        (t.tags ?? []).some((tag) => normalize(tag).includes(n)),
    )
  }, [q, tmdbKey, hits, pool])

  const scope = useMemo(() => (only ? [only] : services), [only, services])
  const feed = useMemo(() => recommend(pool, signals, scope, CHIPS[chip].filter, 48), [pool, signals, scope, chip])

  const seen = useMemo(
    () => [...signals.liked, ...signals.disliked, ...signals.watchlist, ...Object.keys(signals.watched)],
    [signals],
  )
  const seed = [...signals.liked].reverse().map((id) => byId.get(id)).find(Boolean)
  const because = seed && chip === 0 ? similarTo(seed, pool, scope, seen, 8) : []
  const shelfIds = new Set(because.map((t) => t.id))
  const mainFeed = feed.filter((p) => !shelfIds.has(p.title.id))
  const watchlist = signals.watchlist.map((id) => byId.get(id)).filter((t): t is Title => Boolean(t))

  const react = (t: Title, r: Reaction) => {
    setSignals((s) => applyReaction(s, t.id, r))
    setLibrary((lib) => ({ ...lib, [t.id]: t }))
  }

  const importHistory = async (file: File) => {
    // Close settings first: the toast that reports the result sits behind an open dialog.
    setSettingsOpen(false)
    // The pool is empty until the live catalog arrives, so matching now would send almost every show to a lookup.
    if (loading) {
      setToast('The live catalog is still loading. Import again once it’s ready.')
      return
    }
    let text: string
    try {
      text = await file.text()
    } catch {
      setToast('Couldn’t read that file. Try downloading it from Netflix again.')
      return
    }
    const rows = readNetflixHistory(text)
    if (rows.length === 0) {
      setToast('That file had no viewing history rows.')
      return
    }
    const { matched, unmatched } = matchHistory(rows, pool)
    const found: Title[] = Object.keys(matched).map((id) => byId.get(id)!)

    // Live mode: look up the most-watched shows that weren't in the pool.
    if (tmdbKey && unmatched.length > 0) {
      setToast('Looking up your shows on TMDB…')
      const lookups = await Promise.all(
        unmatched.slice(0, 15).map(async ({ name, plays }) => {
          const results = await searchTitles(tmdbKey, name, 3).catch(() => [])
          const hit = results.find((t) => normalize(t.name) === normalize(name)) ?? results[0]
          return hit ? { hit, plays } : null
        }),
      )
      for (const l of lookups) {
        if (!l) continue
        matched[l.hit.id] = (matched[l.hit.id] ?? 0) + l.plays
        found.push(l.hit)
      }
    }

    setSignals((s) => {
      const watched = { ...s.watched }
      // Netflix exports are cumulative, so an import is a snapshot: take the larger count, never add to it.
      for (const [id, plays] of Object.entries(matched)) watched[id] = Math.max(watched[id] ?? 0, plays)
      return { ...s, watched }
    })
    setLibrary((lib) => ({ ...lib, ...Object.fromEntries(found.map((t) => [t.id, t])) }))
    setView('home')
    setQuery('')
    const titles = new Set(found.map((t) => t.id)).size
    setToast(
      titles
        ? `Imported ${plural(rows.length, 'entry', 'entries')}: matched ${plural(titles, 'title')}. Your feed is updated.`
        : tmdbKey
          ? `Read ${plural(rows.length, 'entry', 'entries')} but couldn’t match any of them on TMDB.`
          : `Read ${plural(rows.length, 'entry', 'entries')} but none are in the demo catalog. Try the live TMDB catalog in settings.`,
    )
  }

  const openTitle = (t: Title) => setOpen(t)
  const goHome = () => {
    setView('home')
    setQuery('')
  }

  const list = (ids: string[]) => ids.map((id) => byId.get(id)).filter((t): t is Title => Boolean(t))
  // Counts use the same lookup as the lists, so a count always matches what its list shows. Reactions made in
  // the other catalog stay saved and come back when switching to it.
  const inCatalog = (ids: string[]) => ids.filter((id) => byId.has(id))
  const counts = {
    watchlist: inCatalog(signals.watchlist).length,
    liked: inCatalog(signals.liked).length,
    history: inCatalog(Object.keys(signals.watched)).length,
  }
  const feedTitle =
    counts.liked || counts.history
      ? 'Recommended for you'
      : services.length
        ? 'Popular on your services'
        : 'Popular across all services'

  return (
    <div className="app">
      <header className="top">
        <button type="button" className="logo" onClick={goHome} aria-label="Ekatra home">
          <span className="logo__mark" aria-hidden="true">
            ▶
          </span>
          <span className="logo__word">ekatra</span>
        </button>
        <form className="search" role="search" onSubmit={(e) => e.preventDefault()}>
          <input
            ref={searchRef}
            type="search"
            placeholder={narrowSearch ? 'Search titles' : 'Search every service'}
            aria-label="Search every service"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <kbd aria-hidden="true">/</kbd>
        </form>
        <div className="top__actions">
          <button type="button" className="source-pill" onClick={() => setSettingsOpen(true)}>
            <span className={`dot${tmdbKey ? (error ? ' dot--error' : ' dot--live') : ''}`} aria-hidden="true" />
            {tmdbKey ? (error ? (error.badKey ? 'Live · key rejected' : 'Live · not reachable') : 'Live · TMDB') : 'Demo catalog'}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? '☀' : '☾'}
          </button>
          <button type="button" className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label="Settings">
            ⚙
          </button>
        </div>
      </header>

      <div className="layout">
        <nav className="side" aria-label="Library">
          {(
            [
              ['home', 'Home', '⌂'],
              ['watchlist', 'Watchlist', '＋'],
              ['liked', 'Liked', '👍'],
              ['history', 'History', '↺'],
            ] as const
          ).map(([v, label, icon]) => (
            <button
              key={v}
              type="button"
              className="side__item"
              aria-current={view === v && !q ? 'page' : undefined}
              onClick={() => {
                setView(v)
                setQuery('')
              }}
            >
              <span className="side__icon" aria-hidden="true">
                {icon}
              </span>
              {label}
              {v !== 'home' && counts[v] > 0 && <span className="side__count">{counts[v]}</span>}
            </button>
          ))}
          <hr />
          <p className="side__heading">Your services</p>
          {services.length === 0 && (
            <button type="button" className="side__item side__item--muted" onClick={() => setSettingsOpen(true)}>
              Pick services
            </button>
          )}
          {services.map((id) => (
            <button
              key={id}
              type="button"
              className="side__item"
              aria-pressed={only === id}
              onClick={() => {
                setOnly(only === id ? null : id)
                setView('home')
                setQuery('')
              }}
            >
              <span className="avatar avatar--sm" style={tintStyle(id)} aria-hidden="true">
                {PROVIDER_BY_ID[id].name[0]}
              </span>
              {PROVIDER_BY_ID[id].name}
            </button>
          ))}
        </nav>

        <main className="main" id="main">
          {error && (
            <div className="banner banner--error" role="alert">
              <span className="banner__text">
                {error.badKey
                  ? 'TMDB rejected the API key. Check it in settings, or switch back to the demo catalog.'
                  : `${error.message} Try again, or switch back to the demo catalog.`}
              </span>
              <span className="banner__actions">
                {!error.badKey && (
                  <button type="button" className="ghost" onClick={() => setAttempt((n) => n + 1)}>
                    Try again
                  </button>
                )}
                <button type="button" className="ghost" onClick={() => setSource({ mode: 'demo' })}>
                  Use demo
                </button>
              </span>
            </div>
          )}

          {/* When the live catalog failed, home shows only the banner: an empty feed with filters would add nothing. */}
          {searchResults !== null ? (
            <section>
              {/* Only the heading is live, so a screen reader hears "Results for …", not every card. */}
              <h2 className="section-title" aria-live="polite">
                {searching
                  ? `Searching for “${q}”…`
                  : searchResults.length
                    ? `Results for “${q}”`
                    : q.length < 2 && tmdbKey
                      ? 'Keep typing…'
                      : tmdbKey && hits?.failed
                        ? `Couldn’t search TMDB for “${q}”.`
                        : `Nothing for “${q}”`}
              </h2>
              {!searching && tmdbKey && hits?.failed && (
                <button
                  type="button"
                  className="ghost"
                  onClick={() => {
                    // Clearing the failed result shows the skeleton until the new search answers. This button
                    // goes away with it, so focus goes back to the search box rather than the page.
                    setHits(null)
                    setSearchAttempt((n) => n + 1)
                    searchRef.current?.focus()
                  }}
                >
                  Try again
                </button>
              )}
              {searching ? (
                <FeedSkeleton count={8} />
              ) : (
                <div className="grid">
                  {searchResults.map((t) => (
                    <TitleCard key={t.id} title={t} services={services} onOpen={openTitle} />
                  ))}
                </div>
              )}
            </section>
          ) : view === 'home' && error ? null : view === 'home' ? (
            <>
              <div className="chips" role="group" aria-label="Filter the feed">
                {CHIPS.map((c, i) => (
                  <button key={c.label} type="button" aria-pressed={chip === i} className="chip" onClick={() => setChip(i)}>
                    {c.label}
                  </button>
                ))}
              </div>

              {only && (
                <p className="scope">
                  Showing only {PROVIDER_BY_ID[only].name}.{' '}
                  <button type="button" className="text-link" onClick={() => setOnly(null)}>
                    Show all services
                  </button>
                </p>
              )}

              {loading && (
                <section>
                  <h2 className="section-title">
                    {feedTitle}
                  </h2>
                  <FeedSkeleton label="Loading the live catalog from TMDB…" />
                </section>
              )}

              {!loading && seed && because.length > 0 && (
                <section className="shelf">
                  <h2 className="section-title">Because you liked {seed.name.split(':')[0]}</h2>
                  <div className="shelf__row">
                    {because.map((t) => (
                      <TitleCard key={t.id} title={t} services={services} onOpen={openTitle} />
                    ))}
                  </div>
                </section>
              )}

              {!loading && chip === 0 && watchlist.length > 0 && (
                <section className="shelf">
                  <h2 className="section-title">Your watchlist</h2>
                  <div className="shelf__row">
                    {watchlist.map((t) => (
                      <TitleCard key={t.id} title={t} services={services} onOpen={openTitle} />
                    ))}
                  </div>
                </section>
              )}

              {!loading && (
                <section>
                  <h2 className="section-title">
                    {feedTitle}
                  </h2>
                  {mainFeed.length === 0 ? (
                    <p className="empty">Nothing here yet. Try another filter or add services in settings.</p>
                  ) : (
                    <div className="grid">
                      {mainFeed.map((p) => (
                        <TitleCard key={p.title.id} title={p.title} services={services} reason={p.reason} onOpen={openTitle} />
                      ))}
                    </div>
                  )}
                </section>
              )}
            </>
          ) : (
            <section>
              <h2 className="section-title">{{ watchlist: 'Watchlist', liked: 'Liked', history: 'History' }[view]}</h2>
              {(() => {
                const items =
                  view === 'watchlist'
                    ? list([...signals.watchlist].reverse())
                    : view === 'liked'
                      ? list([...signals.liked].reverse())
                      : list(Object.entries(signals.watched).sort((a, b) => b[1] - a[1]).map(([id]) => id))
                if (items.length === 0) {
                  return (
                    <p className="empty">
                      {view === 'history'
                        ? 'Mark titles as watched, or import your Netflix viewing history from settings.'
                        : `Nothing ${view === 'liked' ? 'liked' : 'saved'} yet. Open any title to add it.`}
                    </p>
                  )
                }
                return (
                  <div className="grid">
                    {items.map((t) => (
                      <TitleCard
                        key={t.id}
                        title={t}
                        services={services}
                        onOpen={openTitle}
                        note={view === 'history' ? watchedNote(t, signals.watched[t.id]) : undefined}
                      />
                    ))}
                  </div>
                )
              })()}
            </section>
          )}

          <footer className="foot">
            Ekatra doesn’t host or play anything. Each title opens on its own service.
            {tmdbKey && ' Catalog from TMDB; streaming availability by JustWatch. This product uses the TMDB API but is not endorsed or certified by TMDB.'}
          </footer>
        </main>
      </div>

      <Modal open={open !== null} onClose={() => setOpen(null)} label={open?.name ?? 'Title'} className="modal--sheet">
        {open && (
          <TitleSheet
            key={open.id}
            title={open}
            pool={pool}
            services={services}
            signals={signals}
            tmdbKey={tmdbKey}
            onReact={react}
            onOpen={openTitle}
          />
        )}
      </Modal>

      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} label="Settings">
        <Settings
          services={services}
          onServices={setServices}
          source={source}
          onSource={(s) => {
            setSettingsOpen(false)
            const same = s.mode === 'demo' ? source.mode === 'demo' : source.mode === 'tmdb' && source.key === s.key
            // Picking the catalog already in use changes nothing, unless it failed to load: then it's a retry.
            if (same && !error) return
            if (same) setAttempt((n) => n + 1)
            else setSource(s)
            // Loading the live catalog is announced by the skeleton's own status, so only the demo switch gets a toast.
            if (s.mode === 'demo') setToast('Switched to the demo catalog.')
          }}
          onImport={importHistory}
          catalogLoading={loading}
          onReset={() => {
            setSignals(EMPTY_SIGNALS)
            setLibrary({})
            setSettingsOpen(false)
            setToast('Cleared.')
          }}
        />
      </Modal>

      <Modal open={!onboarded} onClose={() => setOnboarded(true)} label="Welcome">
        <Onboarding
          pool={pool}
          services={services}
          onServices={setServices}
          onDone={(liked) => {
            setSignals((s) => ({ ...s, liked: [...new Set([...s.liked, ...liked.map((t) => t.id)])] }))
            setLibrary((lib) => ({ ...lib, ...Object.fromEntries(liked.map((t) => [t.id, t])) }))
            setOnboarded(true)
          }}
        />
      </Modal>

      {/* The live region stays in the page; screen readers can miss one that's added along with its text. */}
      <div role="status">{toast && <div className="toast">{toast}</div>}</div>
    </div>
  )
}
