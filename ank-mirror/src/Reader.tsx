import { useCallback, useEffect, useRef, useState } from 'react'
import type { TouchEvent as ReactTouchEvent } from 'react'
import { editionStatus, pageUrl, sakalReaderUrl } from './api'
import type { City, Edition, Paper } from './api'

const DIGITS = '०१२३४५६७८९'
const mrNum = (n: number | string) => String(n).replace(/\d/g, (d) => DIGITS[Number(d)])

/** The page being turned away: it stays on top and folds off while the next page settles in under it. */
interface Turn {
  from: number
  dir: 1 | -1
  id: number
}

const SWIPE_MIN = 60
/** How often the reader asks how the background download is going. */
const POLL_MS = 1500

export function Reader({ edition, paper, city, label, freePages, onClose }: {
  edition: Edition; paper: Paper; city: City; label: string; freePages: number; onClose: () => void
}) {
  const [n, setN] = useState(1)
  const [turn, setTurn] = useState<Turn | null>(null)
  // Pages 1..ready are downloaded; more may still be on the way until done.
  const [ready, setReady] = useState(edition.pages)
  const [done, setDone] = useState(edition.done)
  const [arriving, setArriving] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const last = ready
  // While pages are still coming, the next one can be opened: the server sends it the moment it arrives.
  const reachable = done ? ready : ready + 1

  // Follow the background download until every free page is in.
  useEffect(() => {
    if (done) return
    let stop = false
    const timer = setInterval(async () => {
      try {
        const s = await editionStatus(edition)
        if (stop) return
        if (!s) { setDone(true); return }
        setReady(s.pages)
        setDone(s.done)
        // The page asked for turned out not to exist (a shorter edition): step back to the last one.
        if (s.done) setN((cur) => Math.min(cur, Math.max(1, s.pages)))
      } catch { /* try again next time */ }
    }, POLL_MS)
    return () => { stop = true; clearInterval(timer) }
  }, [edition, done])

  const go = useCallback((to: number) => {
    const next = Math.min(reachable, Math.max(1, to))
    if (next === n) return
    setTurn({ from: n, dir: next > n ? 1 : -1, id: Date.now() })
    setN(next)
    // Tall pages: bring the top of the new page into view.
    const top = stage.current ? stage.current.getBoundingClientRect().top + window.scrollY - 72 : 0
    if (window.scrollY > top) window.scrollTo({ top })
    setArriving(next > ready)
  }, [n, reachable, ready])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return
      if (e.key === 'ArrowRight' || e.key === 'PageDown') go(n + 1)
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(n - 1)
      else if (e.key === 'Home') go(1)
      else if (e.key === 'End') go(reachable)
      else if (e.key === 'Escape') onClose()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [n, reachable, go, onClose])

  // Pull each downloaded page into the browser as soon as the server has it, so turning is instant.
  useEffect(() => {
    for (let p = 2; p <= ready; p++) new Image().src = pageUrl(edition, p)
  }, [edition, ready])

  // A sideways swipe turns the page; a pinch-zoomed page scrolls as usual.
  const onTouchStart = (e: ReactTouchEvent) => {
    const zoomed = (window.visualViewport?.scale ?? 1) > 1.05
    touch.current = e.touches.length === 1 && !zoomed ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null
  }
  const onTouchEnd = (e: ReactTouchEvent) => {
    const start = touch.current
    touch.current = null
    if (!start || e.changedTouches.length !== 1) return
    const dx = e.changedTouches[0].clientX - start.x
    const dy = e.changedTouches[0].clientY - start.y
    if (Math.abs(dx) > SWIPE_MIN && Math.abs(dx) > 1.5 * Math.abs(dy)) go(n + (dx < 0 ? 1 : -1))
  }

  const pages = Array.from({ length: last }, (_, i) => i + 1)
  const alt = (p: number) => `${paper.name.en} ${label}, page ${p}`

  return (
    <section className="reader" aria-label={`${paper.name.en} ${label} ${edition.date}`}>
      <div className="reader__bar">
        <button className="ghost" onClick={onClose}>← सर्व अंक</button>
        <strong className="reader__title">{paper.name.mr} · {label} · {edition.date}</strong>
        <span className="reader__count" aria-live="polite">पान {mrNum(n)} / {mrNum(Math.max(last, n))}{done ? '' : '…'}</span>
        <span className="reader__progress" aria-hidden="true">
          <span className="reader__progress-loaded" style={{ width: done ? '100%' : `${Math.min(95, (ready / (ready + 1)) * 100)}%` }} />
          <span style={{ width: `${(n / Math.max(last, n)) * 100}%` }} />
        </span>
      </div>

      <div className={`stage${arriving ? ' stage--waiting' : ''}`} ref={stage} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <img
          key={n}
          className={`stage__page${turn ? ` stage__page--in-${turn.dir > 0 ? 'fwd' : 'back'}` : ''}`}
          src={pageUrl(edition, n)}
          alt={alt(n)}
          draggable={false}
          onLoad={() => { setArriving(false); if (n > ready) setReady(n) }}
          onError={() => { setArriving(false); setDone(true); setN((cur) => Math.max(1, Math.min(cur, ready))) }}
        />
        {arriving && <div className="stage__arriving" role="status"><span className="spinner" aria-hidden="true" />Page {mrNum(n)} is on its way…</div>}
        {turn && (
          <img
            key={turn.id}
            className={`stage__leaf stage__leaf--${turn.dir > 0 ? 'fwd' : 'back'}`}
            src={pageUrl(edition, turn.from)}
            alt=""
            aria-hidden="true"
            draggable={false}
            onAnimationEnd={() => setTurn((t) => (t?.id === turn.id ? null : t))}
          />
        )}
        <div className="stage__side stage__side--prev">
          <button className="turn" onClick={() => go(n - 1)} disabled={n === 1} aria-label="Previous page" title="Previous page (←)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
        </div>
        <div className="stage__side stage__side--next">
          <button className="turn" onClick={() => go(n + 1)} disabled={n >= reachable} aria-label="Next page" title="Next page (→)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
          </button>
        </div>
      </div>

      <nav className="strip" aria-label="Pages">
        {pages.map((p) => (
          <button key={p} className="strip__page" aria-current={p === n ? 'page' : undefined} aria-label={`Page ${p}`} onClick={() => go(p)}>
            <img src={pageUrl(edition, p)} alt="" loading="lazy" draggable={false} />
            <span>{mrNum(p)}</span>
          </button>
        ))}
        {!done && (
          <button className="strip__page strip__page--coming" aria-label={`Page ${ready + 1}, downloading`} onClick={() => go(ready + 1)}>
            <span className="spinner" aria-hidden="true" />
            <span>{mrNum(ready + 1)}</span>
          </button>
        )}
      </nav>
      <p className="hint">Swipe, tap the arrows or use ← → to turn pages.</p>

      {done && n === last && last >= freePages && (
        <div className="endcard">
          <strong>That’s the free part of this edition.</strong>
          <span>Sakal shows the first {freePages} pages to everyone. The rest needs a Sakal+ subscription.</span>
          <a className="card__btn" href={sakalReaderUrl(city.location, edition.edition, edition.date, freePages + 1)} rel="noreferrer noopener" target="_blank">Continue on Sakal ↗</a>
        </div>
      )}
      <p className="note">Fetched for your own reading and not kept. Original: <a href={sakalReaderUrl(city.location, edition.edition, edition.date)} rel="noreferrer noopener" target="_blank">{paper.name.en} epaper</a>.</p>
    </section>
  )
}
