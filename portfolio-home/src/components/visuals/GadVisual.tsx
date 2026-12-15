import { useEffect, useState } from 'react'

// A few real forts, in the order a trekker might climb them, with the rank each count earns.
const CLIMBS = [
  { fort: 'सिंहगड', district: 'पुणे' },
  { fort: 'राजगड', district: 'पुणे' },
  { fort: 'तोरणा', district: 'पुणे' },
  { fort: 'रायगड', district: 'रायगड' },
  { fort: 'प्रतापगड', district: 'सातारा' },
  { fort: 'साल्हेर', district: 'नाशिक' },
]
const RANKS: [number, string][] = [
  [0, 'नवा मावळा'],
  [1, 'मावळा'],
  [5, 'शिलेदार'],
]
const GRID = 36

/** Gad Passport: forts get stamped one by one, the count and rank go up, and the district grid fills. */
export default function GadVisual({ active }: { active: boolean }) {
  const [n, setN] = useState(2)
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setN((x) => (x >= CLIMBS.length ? 0 : x + 1)), 1500)
    return () => clearInterval(t)
  }, [active])

  const rank = RANKS.filter(([min]) => n >= min).pop()![1]
  const last = n > 0 ? CLIMBS[n - 1] : null
  return (
    <div className="vis vis-gad" data-active={active}>
      <div className="gad-head">
        <span className="gad-mast">गड पासपोर्ट</span>
        <span className="gad-rank">{rank}</span>
      </div>
      <div className="gad-count" aria-hidden="true">
        <strong>{n}</strong>
        <span>गड सर</span>
      </div>
      <div className="gad-grid" aria-hidden="true">
        {Array.from({ length: GRID }, (_, i) => (
          <span key={i} className={i < n * 3 ? 'on' : undefined} />
        ))}
      </div>
      {last && (
        <div className="gad-stamp" key={last.fort} aria-hidden="true">
          <span>{last.fort}</span>
          <em>{last.district} · GPS ✓</em>
        </div>
      )}
    </div>
  )
}
