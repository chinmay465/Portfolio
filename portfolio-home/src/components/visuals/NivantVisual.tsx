import { useEffect, useRef } from 'react'
import { wavePath } from '../../lib/wave'

const W = 420
const H = 180

/** Noisy on the left, settling into a calm line once past the middle. */
const settle = (u: number) => {
  const k = Math.min(1, Math.max(0, (u - 0.34) / 0.32))
  return 1 - k * k * (3 - 2 * k)
}

const frame = (t: number) => wavePath(W, H, t, settle)

/** Nivant at work: sound flows through the model and comes out with the noise gone. */
export default function NivantVisual({ active }: { active: boolean }) {
  const line = useRef<SVGPathElement>(null)
  const time = useRef(0)

  useEffect(() => {
    if (!active) return
    let raf = 0
    let prev = performance.now()
    const step = (now: number) => {
      time.current += Math.max(0, now - prev) / 1000
      prev = now
      line.current?.setAttribute('d', frame(time.current))
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [active])

  return (
    <div className="vis vis-nivant" data-active={active}>
      <div className="nv-head">
        <span>Original</span>
        <span className="on">Cleaned</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <line className="nv-split" x1={W / 2} y1="8" x2={W / 2} y2={H - 8} />
        <path ref={line} className="nv-wave" d={frame(0)} />
      </svg>
      <div className="nv-meta">
        <span>
          <strong>निवांत</strong> voice stays, noise goes
        </span>
      </div>
      <p className="vis-note">Illustration</p>
    </div>
  )
}
