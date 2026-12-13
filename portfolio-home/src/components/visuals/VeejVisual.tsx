import { useEffect, useState } from 'react'

const W = 420
const H = 250
const STEP_MS = 2200

interface Block {
  name: string
  x: number
  y: number
}

// A small map of Pune and Pimpri-Chinchwad: each block is an area, lit until its cut.
const BLOCKS: Block[] = [
  { name: 'Wakad', x: 18, y: 22 },
  { name: 'Pimpri', x: 124, y: 22 },
  { name: 'Baner', x: 18, y: 92 },
  { name: 'Shivajinagar', x: 124, y: 92 },
  { name: 'Kothrud', x: 18, y: 162 },
  { name: 'Hadapsar', x: 124, y: 162 },
]
const BW = 98
const BH = 60

// Made-up notices the visual cycles through: which area, when, and the reminder.
const NOTICES = [
  { area: 'Kothrud', when: 'Today, 10 AM to 3 PM', remind: '9 AM' },
  { area: 'Wakad', when: 'Tomorrow, 9 AM to 1 PM', remind: '8 AM' },
  { area: 'Hadapsar', when: 'Today, 2 PM to 5 PM', remind: '1 PM' },
  { area: 'Baner', when: 'Tomorrow, 2 PM to 5 PM', remind: '1 PM' },
]

const PHONE = { x: 256, y: 14, w: 144, h: 222 }

/**
 * Veej at work: a planned cut is matched to one of your areas, that area goes
 * dark on the map, and the phone gets a reminder before it starts.
 */
export default function VeejVisual({ active }: { active: boolean }) {
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setStep((s) => s + 1), STEP_MS)
    return () => clearInterval(t)
  }, [active])

  const notice = NOTICES[step % NOTICES.length]
  const cx = PHONE.x + PHONE.w / 2

  return (
    <div className="vis vis-veej" data-active={active}>
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        {BLOCKS.map((b) => {
          const cut = b.name === notice.area
          return (
            <g key={b.name} className={`vj-block${cut ? ' cut' : ''}`} transform={`translate(${b.x} ${b.y})`}>
              <rect width={BW} height={BH} rx="10" />
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <rect key={i} className="vj-win" x={12 + (i % 3) * 16} y={12 + Math.floor(i / 3) * 14} width="9" height="8" rx="1.5" />
              ))}
              <text x="12" y={BH - 10} className="vj-name">
                {b.name}
              </text>
            </g>
          )
        })}

        <path className="vj-wire" d={`M222 ${PHONE.y + 120} C240 ${PHONE.y + 120} 244 ${PHONE.y + 104} ${PHONE.x} ${PHONE.y + 104}`} />

        <g className="vj-phone">
          <rect x={PHONE.x} y={PHONE.y} width={PHONE.w} height={PHONE.h} rx="20" className="vj-body" />
          <rect x={PHONE.x + 8} y={PHONE.y + 10} width={PHONE.w - 16} height={PHONE.h - 20} rx="13" className="vj-screen" />
          <path className="vj-bolt" transform={`translate(${cx - 12} ${PHONE.y + 26})`} d="M13 2 4 14h6l-1 8 9-12h-6z" />
          <text x={cx} y={PHONE.y + 72} className="vj-brand">
            Veej
          </text>
          <g key={step} className={`vj-notif${active ? ' new' : ''}`}>
            <rect x={PHONE.x + 12} y={PHONE.y + 88} width={PHONE.w - 24} height="62" rx="9" />
            <text x={PHONE.x + 20} y={PHONE.y + 104} className="vj-notif-title">
              Cut in {notice.area}
            </text>
            <text x={PHONE.x + 20} y={PHONE.y + 120} className="vj-notif-line">
              {notice.when}
            </text>
            <text x={PHONE.x + 20} y={PHONE.y + 138} className="vj-notif-line">
              Reminder at {notice.remind}
            </text>
          </g>
          <rect x={PHONE.x + 22} y={PHONE.y + 172} width={PHONE.w - 44} height="22" rx="11" className="vj-chip" />
          <text x={cx} y={PHONE.y + 187} className="vj-chip-text">
            Remind me
          </text>
        </g>
      </svg>
      <div className="sw-meta">
        <span>
          <strong>{notice.area}</strong> · {notice.when}
        </span>
        <span>
          Reminder at <strong>{notice.remind}</strong>
        </span>
      </div>
      <p className="vis-note">Made-up notices</p>
    </div>
  )
}
