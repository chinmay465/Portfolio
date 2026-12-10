import { useCallback, useEffect, useState } from 'react'
import { loadLibrary, openEdition } from './api'
import type { City, Edition, Library } from './api'
import { Reader } from './Reader'
import { parseRoute, readerPath, sameEdition } from './route'
import type { EditionRef, Route } from './route'

const editionKey = (e: EditionRef) => `${e.paper}/${e.city}/${e.edition}/${e.date}`

export default function App() {
  const [lib, setLib] = useState<Library | null>(null)
  const [error, setError] = useState('')
  const [city, setCity] = useState('')
  const [date, setDate] = useState('')
  const [edition, setEdition] = useState('Main')
  const [open, setOpen] = useState<Edition | null>(null)
  const [busy, setBusy] = useState('')
  const [note, setNote] = useState<Record<string, string>>({})
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.pathname))

  // Each screen has its own address, so the phone's back button goes from the reader to the list.
  const show = useCallback((next: Route) => {
    setRoute(next)
    if (next.kind === 'home') setOpen(null)
  }, [])

  const go = useCallback((path: string, how: { replace?: boolean; fromHome?: boolean } = {}) => {
    const state = how.fromHome ? { fromHome: true } : null
    if (how.replace) window.history.replaceState(state, '', path)
    else window.history.pushState(state, '', path)
    show(parseRoute(path))
  }, [show])

  useEffect(() => {
    const onPop = () => show(parseRoute(window.location.pathname))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [show])

  // Back to the list: step back in history when the list is where we came from, so it isn't stacked twice.
  const close = useCallback(() => {
    if ((window.history.state as { fromHome?: boolean } | null)?.fromHome) window.history.back()
    else go('/', { replace: true })
  }, [go])

  useEffect(() => {
    loadLibrary().then((l) => {
      setLib(l)
      setCity(l.cities[0]?.id ?? '')
      setDate(l.today)
    }).catch((e: Error) => setError(e.message))
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }, [])

  const read = useCallback(async (paper: string) => {
    const key = `${paper}/${city}/${edition}/${date}`
    setBusy(paper)
    setNote((n) => ({ ...n, [key]: '' }))
    try {
      const result = await openEdition(paper, city, edition, date)
      if (result.status === 'ok') {
        setOpen({ paper, city, edition, date, pages: result.pages, done: result.done })
        go(readerPath({ paper, city, edition, date }), { fromHome: true })
      } else setNote((n) => ({ ...n, [key]: result.note }))
    } catch (e) {
      setNote((n) => ({ ...n, [key]: (e as Error).message }))
    } finally {
      setBusy('')
    }
  }, [city, edition, date, go])

  // A reader address opened directly (a reload, or the forward button): open that edition.
  useEffect(() => {
    if (!lib || route.kind !== 'reader' || (open && sameEdition(open, route))) return
    const want: EditionRef = { paper: route.paper, city: route.city, edition: route.edition, date: route.date }
    let live = true
    const failed = (msg: string) => {
      setNote((n) => ({ ...n, [editionKey(want)]: msg }))
      go('/', { replace: true })
    }
    openEdition(want.paper, want.city, want.edition, want.date).then((result) => {
      if (!live) return
      if (result.status !== 'ok') return failed(result.note)
      // Point the list at the same edition, for when you go back to it.
      if (lib.cities.some((c) => c.id === want.city)) setCity(want.city)
      if (lib.dates.includes(want.date)) setDate(want.date)
      setEdition(want.edition)
      setOpen({ ...want, pages: result.pages, done: result.done })
    }).catch((e: Error) => { if (live) failed(e.message) })
    return () => { live = false }
  }, [lib, route, open, go])

  if (error) return <main className="shell"><p role="alert">Couldn’t load the reader: {error}</p></main>
  if (!lib) return <main className="shell"><p>लोड होत आहे…</p></main>

  const paperById = (id: string) => lib.papers.find((p) => p.id === id)!
  const cityById = (id: string) => lib.cities.find((c) => c.id === id)!
  const editionLabel = (c: City, id: string) => c.editions.find((e) => e.id === id)?.label ?? id
  if (route.kind === 'reader') {
    if (open && sameEdition(open, route)) {
      const c = cityById(open.city)
      return (
        <main className="shell">
          <Reader key={editionKey(open)} edition={open} paper={paperById(open.paper)} city={c} label={editionLabel(c, open.edition)} freePages={lib.freePages} onClose={close} />
        </main>
      )
    }
    const c = lib.cities.find((x) => x.id === route.city)
    return (
      <main className="shell">
        <header className="reader__bar">
          <button className="ghost" onClick={close}>← सर्व अंक</button>
        </header>
        <p className="status" role="status">Getting page 1 of {c ? editionLabel(c, route.edition) : route.edition}…</p>
      </main>
    )
  }
  const current = cityById(city)
  const isSunday = new Date(`${date}T00:00:00Z`).getUTCDay() === 0

  const fetched = lib.papers.filter((p) => p.mode === 'mirror')
  const linked = lib.papers.filter((p) => p.mode === 'link')

  return (
    <main className="shell">
      <header className="topbar">
        <span className="brand">
          <span className="brand__mark" aria-hidden="true">अं</span>
          <span>
            <span className="brand__name">अंक</span>
            <span className="brand__tag"> · private reader</span>
          </span>
        </span>
        <span className="actions">
          <label className="field">City
            <select value={city} onChange={(e) => { setCity(e.target.value); setEdition('Main') }}>
              {lib.cities.map((c) => <option key={c.id} value={c.id}>{c.mr} · {c.en}</option>)}
            </select>
          </label>
          <label className="field">Edition
            <select value={edition} onChange={(e) => setEdition(e.target.value)}>
              {current?.editions.map((e) => (
                <option key={e.id} value={e.id} disabled={e.sunday && !isSunday}>{e.label}</option>
              ))}
            </select>
          </label>
          <label className="field">Date
            <select value={date} onChange={(e) => {
              setDate(e.target.value)
              // Saptarang comes out on Sundays only.
              if (new Date(`${e.target.value}T00:00:00Z`).getUTCDay() !== 0 && current?.editions.find((x) => x.id === edition)?.sunday) setEdition('Main')
            }}>
              {lib.dates.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
          <form method="post" action="/logout"><button className="ghost" type="submit">Sign out</button></form>
        </span>
      </header>

      <h2 className="section-title">Read here</h2>
      <ul className="grid">
        {fetched.map((p) => {
          const loading = busy === p.id
          const msg = note[`${p.id}/${city}/${edition}/${date}`]
          return (
            <li key={p.id} className="card" style={{ '--hue': p.hue } as React.CSSProperties}>
              <div className="card__masthead">{p.name.mr}</div>
              <div className="card__body">
                <span className="card__alt">{p.name.en}</span>
                <span className="status" role="status">
                  {loading ? `Getting page 1 of ${editionLabel(current, edition)}…` : msg || `First ${lib.freePages} pages, fetched when you open it. The rest need Sakal+.`}
                </span>
                <button className="card__btn" disabled={Boolean(busy)} onClick={() => void read(p.id)}>
                  {loading ? 'उघडत आहे…' : 'वाचा · Read'}
                </button>
              </div>
            </li>
          )
        })}
      </ul>

      <h2 className="section-title">On the publisher’s site</h2>
      <ul className="grid">
        {linked.map((p) => (
          <li key={p.id} className="card" style={{ '--hue': p.hue } as React.CSSProperties}>
            <div className="card__masthead">{p.name.mr}</div>
            <div className="card__body">
              <span className="card__alt">{p.name.en}</span>
              <span className="status">{p.reason}</span>
              <a className="card__btn card__btn--out" href={p.url} target="_blank" rel="noreferrer noopener">Open epaper ↗</a>
            </div>
          </li>
        ))}
      </ul>
    </main>
  )
}
