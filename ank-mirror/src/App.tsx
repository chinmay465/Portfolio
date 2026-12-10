import { useCallback, useEffect, useMemo, useState } from 'react'
import { loadLibrary, pageUrl, requestRefresh } from './api'
import type { Edition, Library, Paper } from './api'

const DIGITS = '०१२३४५६७८९'
const mrNum = (n: number | string) => String(n).replace(/\d/g, (d) => DIGITS[Number(d)])

function Reader({ edition, paper, onClose }: { edition: Edition; paper: Paper; onClose: () => void }) {
  const [n, setN] = useState(1)
  const go = useCallback((to: number) => {
    setN(Math.min(edition.pages, Math.max(1, to)))
    window.scrollTo({ top: 0 })
  }, [edition.pages])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(n + 1)
      if (e.key === 'ArrowLeft') go(n - 1)
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [n, go, onClose])
  // Warm the next page so turning feels instant.
  useEffect(() => {
    if (n < edition.pages) new Image().src = pageUrl(edition, n + 1)
  }, [n, edition])

  return (
    <section className="reader" aria-label={`${paper.name.en} ${edition.date}`}>
      <div className="reader__bar">
        <button className="ghost" onClick={onClose}>← सर्व अंक</button>
        <strong>{paper.name.mr} · {edition.date}</strong>
        <span className="actions">
          <button className="ghost" onClick={() => go(n - 1)} disabled={n === 1}>मागे</button>
          <span>पान {mrNum(n)} / {mrNum(edition.pages)}</span>
          <button className="ghost" onClick={() => go(n + 1)} disabled={n === edition.pages}>पुढे</button>
        </span>
      </div>
      <nav className="thumbs" aria-label="Pages">
        {Array.from({ length: edition.pages }, (_, i) => i + 1).map((p) => (
          <button key={p} className="ghost" aria-current={p === n ? 'page' : undefined} onClick={() => go(p)}>{mrNum(p)}</button>
        ))}
      </nav>
      <img className="reader__page" src={pageUrl(edition, n)} alt={`${paper.name.en}, page ${n}`} />
      <p className="note">Saved copy for your own reading. Original: <a href={paper.url} rel="noreferrer noopener" target="_blank">{paper.name.en} epaper</a>.</p>
    </section>
  )
}

export default function App() {
  const [lib, setLib] = useState<Library | null>(null)
  const [error, setError] = useState('')
  const [city, setCity] = useState('')
  const [date, setDate] = useState('')
  const [open, setOpen] = useState<Edition | null>(null)
  const [refreshNote, setRefreshNote] = useState('')

  const reload = useCallback(() => {
    loadLibrary().then((l) => {
      setLib(l)
      setCity((c) => c || l.cities[0]?.id || '')
      setDate((d) => d || l.today)
    }).catch((e: Error) => setError(e.message))
  }, [])
  useEffect(reload, [reload])

  useEffect(() => {
    document.documentElement.dataset.theme = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }, [])

  const dates = useMemo(() => {
    const set = new Set([lib?.today ?? '', ...(lib?.editions ?? []).map((e) => e.date)].filter(Boolean))
    return [...set].sort().reverse()
  }, [lib])

  if (error) return <main className="shell"><p role="alert">Couldn’t load the reader: {error}</p></main>
  if (!lib) return <main className="shell"><p>लोड होत आहे…</p></main>

  const paperById = (id: string) => lib.papers.find((p) => p.id === id)!
  if (open) return <main className="shell"><Reader edition={open} paper={paperById(open.paper)} onClose={() => setOpen(null)} /></main>

  const mirrored = lib.papers.filter((p) => p.mode === 'mirror')
  const linked = lib.papers.filter((p) => p.mode === 'link')
  const find = (paper: string) => lib.editions.find((e) => e.paper === paper && e.city === city && e.date === date)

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
            <select value={city} onChange={(e) => setCity(e.target.value)}>
              {lib.cities.map((c) => <option key={c.id} value={c.id}>{c.mr} · {c.en}</option>)}
            </select>
          </label>
          <label className="field">Date
            <select value={date} onChange={(e) => setDate(e.target.value)}>
              {dates.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
          <form method="post" action="/logout"><button className="ghost" type="submit">Sign out</button></form>
        </span>
      </header>

      <h2 className="section-title">Saved here</h2>
      <ul className="grid">
        {mirrored.map((p) => {
          const e = find(p.id)
          const ready = e?.status === 'ok' && e.pages > 0
          return (
            <li key={p.id} className="card" style={{ '--hue': p.hue } as React.CSSProperties}>
              <div className="card__masthead">{p.name.mr}</div>
              <div className="card__body">
                <span className="card__alt">{p.name.en}</span>
                <span className={`status${ready ? ' status--ok' : ''}`}>
                  {ready ? `${e!.pages} pages saved` : e ? (e.note ?? 'Not saved') : 'Not saved yet for this date'}
                </span>
                <button className="card__btn" disabled={!ready} onClick={() => e && setOpen(e)}>वाचा · Read</button>
              </div>
            </li>
          )
        })}
      </ul>
      {date === lib.today && (
        <p className="note">
          The daily run saves today’s editions in the morning.{' '}
          <button className="ghost" onClick={async () => {
            const started = await requestRefresh()
            setRefreshNote(started ? 'Fetching now. Check back in a few minutes.' : 'A fetch ran recently or isn’t switched on.')
            setTimeout(reload, 60_000)
          }}>Fetch today now</button>{' '}
          <span role="status">{refreshNote}</span>
        </p>
      )}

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
