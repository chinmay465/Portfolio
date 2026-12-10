import { useCallback, useEffect, useState } from 'react'
import { loadLibrary, openEdition, pageUrl, sakalReaderUrl } from './api'
import type { City, Edition, Library, Paper } from './api'

const DIGITS = '०१२३४५६७८९'
const mrNum = (n: number | string) => String(n).replace(/\d/g, (d) => DIGITS[Number(d)])

function Reader({ edition, paper, city, label, freePages, onClose }: {
  edition: Edition; paper: Paper; city: City; label: string; freePages: number; onClose: () => void
}) {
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
  // The free pages are on the server already; pull them into the browser now.
  useEffect(() => {
    for (let p = 2; p <= edition.pages; p++) new Image().src = pageUrl(edition, p)
  }, [edition])

  return (
    <section className="reader" aria-label={`${paper.name.en} ${edition.date}`}>
      <div className="reader__bar">
        <button className="ghost" onClick={onClose}>← सर्व अंक</button>
        <strong>{paper.name.mr} · {label} · {edition.date}</strong>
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
      {n === edition.pages && edition.pages >= freePages && (
        <p className="note">
          Sakal shows the first {freePages} pages free. The rest of this edition needs a Sakal+ subscription:{' '}
          <a href={sakalReaderUrl(city.location, edition.edition, edition.date, freePages + 1)} rel="noreferrer noopener" target="_blank">continue on Sakal ↗</a>
        </p>
      )}
      <p className="note">Fetched for your own reading and not kept. Original: <a href={sakalReaderUrl(city.location, edition.edition, edition.date)} rel="noreferrer noopener" target="_blank">{paper.name.en} epaper</a>.</p>
    </section>
  )
}

export default function App() {
  const [lib, setLib] = useState<Library | null>(null)
  const [error, setError] = useState('')
  const [city, setCity] = useState('')
  const [date, setDate] = useState('')
  const [edition, setEdition] = useState('Main')
  const [open, setOpen] = useState<Edition | null>(null)
  const [busy, setBusy] = useState('')
  const [note, setNote] = useState<Record<string, string>>({})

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
      if (result.status === 'ok') setOpen({ paper, city, edition, date, pages: result.pages })
      else setNote((n) => ({ ...n, [key]: result.note }))
    } catch (e) {
      setNote((n) => ({ ...n, [key]: (e as Error).message }))
    } finally {
      setBusy('')
    }
  }, [city, edition, date])

  if (error) return <main className="shell"><p role="alert">Couldn’t load the reader: {error}</p></main>
  if (!lib) return <main className="shell"><p>लोड होत आहे…</p></main>

  const paperById = (id: string) => lib.papers.find((p) => p.id === id)!
  const cityById = (id: string) => lib.cities.find((c) => c.id === id)!
  const editionLabel = (c: City, id: string) => c.editions.find((e) => e.id === id)?.label ?? id
  if (open) {
    const c = cityById(open.city)
    return (
      <main className="shell">
        <Reader edition={open} paper={paperById(open.paper)} city={c} label={editionLabel(c, open.edition)} freePages={lib.freePages} onClose={() => setOpen(null)} />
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
                  {loading ? `Getting ${editionLabel(current, edition)}…` : msg || `First ${lib.freePages} pages, fetched when you open it. The rest need Sakal+.`}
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
