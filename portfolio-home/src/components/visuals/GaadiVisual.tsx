import { useEffect, useState } from 'react'

const W = 420
const H = 250
const STEP_MS = 2400

// The listing sites round the radar, and the made-up finds the visual cycles through.
const CX = 118
const CY = 125
const R = 96
const SITES = ['OLX', 'Cars24', 'Spinny', 'CarDekho', 'CarWale', 'Droom']
const FINDS = [
  { site: 1, kind: 'New listing', title: '2019 Swift VXI', price: '₹5.15 L' },
  { site: 2, kind: 'Price drop', title: '2018 Swift ZXi', price: '₹4.95 L to ₹4.68 L' },
  { site: 0, kind: 'New listing', title: '2019 Swift VXI CNG', price: '₹4.55 L' },
  { site: 5, kind: 'Price drop', title: '2017 Swift LXi', price: '₹3.8 L to ₹3.6 L' },
]

const PHONE = { x: 262, y: 14, w: 140, h: 222 }

const at = (i: number, r = R) => {
  const a = (i / SITES.length) * Math.PI * 2 - Math.PI / 2
  return { x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r }
}

/**
 * Gaadi Radar at work: the sweep passes over the listing sites, one of them lights up
 * with a find, and the phone shows the alert.
 */
export default function GaadiVisual({ active }: { active: boolean }) {
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setStep((s) => s + 1), STEP_MS)
    return () => clearInterval(t)
  }, [active])

  const find = FINDS[step % FINDS.length]
  const hit = at(find.site, R - 22)
  const px = PHONE.x + 12

  return (
    <div className="vis vis-gaadi" data-active={active}>
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        {[R, R * 0.66, R * 0.33].map((r) => (
          <circle key={r} className="gv-ring" cx={CX} cy={CY} r={r} />
        ))}
        <path className="gv-cross" d={`M${CX - R} ${CY}H${CX + R}M${CX} ${CY - R}V${CY + R}`} />
        <g className="gv-sweep" style={{ transformOrigin: `${CX}px ${CY}px` }}>
          <path d={`M${CX} ${CY}L${CX} ${CY - R}A${R} ${R} 0 0 1 ${CX + R * Math.sin(0.6)} ${CY - R * Math.cos(0.6)}Z`} />
        </g>
        {SITES.map((name, i) => {
          const p = at(i)
          return (
            <g key={name} className={`gv-site${i === find.site ? ' on' : ''}`}>
              <circle cx={p.x} cy={p.y} r="4" />
              <text x={p.x} y={p.y + (p.y < CY ? -9 : 16)} className="gv-site-name">
                {name}
              </text>
            </g>
          )
        })}
        <circle key={`hit-${step}`} className={`gv-blip${active ? ' new' : ''}`} cx={hit.x} cy={hit.y} r="5" />

        <g className="gv-phone">
          <rect x={PHONE.x} y={PHONE.y} width={PHONE.w} height={PHONE.h} rx="20" className="gv-body" />
          <rect x={PHONE.x + 8} y={PHONE.y + 10} width={PHONE.w - 16} height={PHONE.h - 20} rx="13" className="gv-screen" />
          <text x={PHONE.x + PHONE.w / 2} y={PHONE.y + 44} className="gv-brand">
            Gaadi Radar
          </text>
          <g key={step} className={`gv-notif${active ? ' new' : ''}`}>
            <rect x={px} y={PHONE.y + 60} width={PHONE.w - 24} height="66" rx="9" />
            <text x={px + 8} y={PHONE.y + 77} className="gv-notif-kind">
              {find.kind} · {SITES[find.site]}
            </text>
            <text x={px + 8} y={PHONE.y + 95} className="gv-notif-title">
              {find.title}
            </text>
            <text x={px + 8} y={PHONE.y + 113} className="gv-notif-line">
              {find.price}
            </text>
          </g>
          {[0, 1].map((i) => (
            <rect key={i} x={px} y={PHONE.y + 138 + i * 30} width={PHONE.w - 24} height="22" rx="7" className="gv-row" />
          ))}
        </g>
      </svg>
      <div className="sw-meta">
        <span>
          <strong>{find.kind}</strong> on {SITES[find.site]}
        </span>
        <span>
          {find.title} · <strong>{find.price}</strong>
        </span>
      </div>
      <p className="vis-note">Made-up listings</p>
    </div>
  )
}
