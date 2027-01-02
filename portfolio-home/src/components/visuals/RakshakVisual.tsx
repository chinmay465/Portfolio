import { useEffect, useState } from 'react'

type Effect = 'map' | 'ring' | 'lock' | 'sim'

interface Scene {
  label: string
  from: string
  ask?: string
  reply: string
  effect: Effect
}

const SCENES: Scene[] = [
  {
    label: 'Locate',
    from: 'Trusted number',
    ask: 'RAKSHAK •••• LOCATE',
    reply: 'Galaxy S24 is here maps.google.com/?q=18.5204,73.8567 (within 12 m, just now). Battery 54%.',
    effect: 'map',
  },
  {
    label: 'Ring',
    from: 'Trusted number',
    ask: 'RAKSHAK •••• RING',
    reply: 'Galaxy S24 is ringing at full volume for 60 s. Send STOP to silence it.',
    effect: 'ring',
  },
  {
    label: 'Lock',
    from: 'Trusted number',
    ask: 'RAKSHAK •••• LOCK',
    reply: 'Galaxy S24 is locked.',
    effect: 'lock',
  },
  {
    label: 'SIM swap',
    from: 'Backup number',
    reply: 'ALERT: the SIM in Galaxy S24 was changed. This text was sent from the new SIM, so its number is the sender.',
    effect: 'sim',
  },
]
const STEP_MS = 3800

function Effect({ effect }: { effect: Effect }) {
  switch (effect) {
    case 'map':
      return (
        <g className="rk-map">
          <path d="M22 62 L98 92 M22 110 L98 70 M60 42 L60 150 M22 138 L98 128" />
          <circle className="rk-pulse" cx="60" cy="96" r="18" />
          <path className="rk-pin" d="M60 106 C52 96 48 90 48 84 a12 12 0 0 1 24 0 c0 6 -4 12 -12 22 Z" />
          <circle className="rk-pin-dot" cx="60" cy="84" r="4" />
        </g>
      )
    case 'ring':
      return (
        <g className="rk-ring">
          <path d="M44 104 a20 20 0 0 1 32 0 v10 l6 8 h-44 l6 -8 Z" />
          <circle cx="60" cy="126" r="4" />
          <path className="rk-wave" d="M34 86 a34 34 0 0 0 0 40 M86 86 a34 34 0 0 1 0 40" />
          <path className="rk-wave rk-wave-2" d="M26 78 a46 46 0 0 0 0 56 M94 78 a46 46 0 0 1 0 56" />
        </g>
      )
    case 'lock':
      return (
        <g className="rk-lock">
          <path className="rk-shackle" d="M48 96 v-12 a12 12 0 0 1 24 0 v12" />
          <rect x="42" y="96" width="36" height="30" rx="6" />
          <circle cx="60" cy="110" r="4" />
        </g>
      )
    case 'sim':
      return (
        <g className="rk-sim">
          <path d="M46 80 h20 l10 10 v40 h-30 Z" />
          <rect x="52" y="98" width="18" height="20" rx="3" />
        </g>
      )
  }
}

/**
 * Rakshak at work, over plain SMS: a trusted number texts the secret code and
 * the phone answers with its location, rings, locks, or warns of a new SIM.
 */
export default function RakshakVisual({ active }: { active: boolean }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setI((n) => (n + 1) % SCENES.length), STEP_MS)
    return () => clearInterval(t)
  }, [active])

  const s = SCENES[i]
  return (
    <div className="vis vis-rakshak" data-active={active}>
      <div className="rk-bar" aria-hidden="true">
        {SCENES.map((x, n) => (
          <span key={x.label} className={n === i ? 'on' : undefined}>
            {x.label}
          </span>
        ))}
      </div>
      <div className="rk-stage" aria-hidden="true">
        <div className="rk-chat" key={`c${i}`}>
          <div className="rk-from">
            <strong>{s.from}</strong>
            <em>SMS, no data</em>
          </div>
          {s.ask && <p className="rk-bubble rk-out">{s.ask}</p>}
          <p className="rk-bubble rk-in">{s.reply}</p>
        </div>
        <svg className={`rk-phone rk-${s.effect}`} key={`p${i}`} viewBox="0 0 120 200">
          <rect className="rk-body" x="10" y="6" width="100" height="188" rx="16" />
          <rect className="rk-screen" x="18" y="22" width="84" height="156" rx="8" />
          <Effect effect={s.effect} />
        </svg>
      </div>
      <p className="vis-note">Simulated texts</p>
    </div>
  )
}
