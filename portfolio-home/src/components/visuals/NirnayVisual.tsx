import { useEffect, useState } from 'react'
import { marathiDate } from '../../lib/format'

const GRS = [
  { dept: 'वित्त', title: 'महागाई भत्त्याच्या दरात वाढ', tag: 'DA' },
  { dept: 'शालेय शिक्षण', title: 'शिक्षकांच्या बदल्यांबाबत सूचना', tag: 'बदली' },
  { dept: 'कृषी', title: 'पीक विमा योजनेसाठी निधी वितरण', tag: 'निधी' },
  { dept: 'सामान्य प्रशासन', title: 'पदभरती प्रक्रियेबाबत परिपत्रक', tag: 'भरती' },
  { dept: 'ग्रामविकास', title: 'निवृत्तिवेतन प्रकरणांचा आढावा', tag: 'निवृत्तिवेतन' },
]
const ALERTS = new Set(['DA', 'बदली'])

/** Nirnay's feed: the day's GRs come in one by one, and those matching an alert keyword light up. */
export default function NirnayVisual({ active }: { active: boolean }) {
  const [today] = useState(() => marathiDate(new Date()))
  const [shown, setShown] = useState(3)
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setShown((n) => (n >= GRS.length ? 1 : n + 1)), 1600)
    return () => clearInterval(t)
  }, [active])

  const visible = GRS.slice(0, shown).reverse()
  const hits = visible.filter((g) => ALERTS.has(g.tag)).length
  return (
    <div className="vis vis-nirnay" data-active={active}>
      <div className="nir-head">
        <span className="nir-mast">निर्णय</span>
        <span className="nir-date">{today}</span>
      </div>
      <div className="nir-alerts" aria-hidden="true">
        {[...ALERTS].map((k) => (
          <span key={k}>{k}</span>
        ))}
        <em>{hits} नवे</em>
      </div>
      <ul className="nir-feed" aria-hidden="true">
        {visible.map((g) => (
          <li key={g.title} className={ALERTS.has(g.tag) ? 'hit' : undefined}>
            <span className="nir-dept">{g.dept}</span>
            <strong>{g.title}</strong>
            <span className="nir-tag">{g.tag}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
