import { useState } from 'react'
import { wavePath } from '../../lib/wave'

const W = 480
const H = 180

/** Nivant's two main controls, drawn: an illustration with no audio. */
export default function NivantDemo() {
  const [cleaned, setCleaned] = useState(true)
  const [removal, setRemoval] = useState(100)
  const left = cleaned ? 1 - removal / 100 : 1

  return (
    <div className="nv-demo" role="region" aria-label="Nivant, noise removal illustration">
      <div className="nv-toggle" role="group" aria-label="Sound">
        {[false, true].map((on) => (
          <button key={String(on)} type="button" aria-pressed={cleaned === on} onClick={() => setCleaned(on)}>
            {on ? 'Cleaned' : 'Original'}
          </button>
        ))}
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Waveform with ${Math.round(left * 100)}% of the noise left`}
      >
        <path className="nv-wave" d={wavePath(W, H, 0, () => left)} />
      </svg>
      <label className="nv-slider">
        <span>
          Noise removal <b>{removal}</b>
        </span>
        <input type="range" min="0" max="100" value={removal} onChange={(e) => setRemoval(Number(e.target.value))} />
      </label>
      <p>{cleaned ? 'Illustration only.' : 'Illustration only. Switch to Cleaned to apply the slider.'}</p>
    </div>
  )
}
