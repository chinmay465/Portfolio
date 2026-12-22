import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'

const BOXES = ['Customer', 'Model', 'Your code', 'Orders API']
const at = (i: number) => `${(i + 0.5) * 25}%`

// A few lines of a sample lesson: what is said, which boxes light up and what travels between them.
const BEATS = [
  { scene: 1, title: 'A question it cannot answer', text: 'A customer asks where order 1042 is.', on: [0, 1], from: 0, to: 1, packet: 'Where is 1042?' },
  { scene: 1, title: 'A question it cannot answer', text: 'So it asks for a tool instead of guessing.', on: [1, 2], from: 1, to: 2, packet: 'get_order(1042)' },
  { scene: 2, title: 'Your code runs the tool', text: 'Your code calls the real orders API.', on: [2, 3], from: 2, to: 3, packet: 'GET /orders/1042' },
  { scene: 2, title: 'Your code runs the tool', text: 'The API sends back the order status.', on: [3, 2], from: 3, to: 2, packet: 'shipped' },
  { scene: 4, title: 'The model answers', text: 'It writes the reply for the customer.', on: [1, 0], from: 1, to: 0, packet: 'Shipped today' },
]
const SCENES = 5
const STILL = { beat: 2, word: 4 }

/** Disha's lesson player in miniature: an animated diagram, a caption spoken word by word and the scene bar. */
export default function DishaVisual({ active }: { active: boolean }) {
  const [pos, setPos] = useState(STILL)
  useEffect(() => {
    if (!active) return
    const t = setInterval(
      () =>
        setPos(({ beat, word }) =>
          word < BEATS[beat].text.split(' ').length - 1 ? { beat, word: word + 1 } : { beat: (beat + 1) % BEATS.length, word: 0 },
        ),
      320,
    )
    return () => clearInterval(t)
  }, [active])

  const b = BEATS[pos.beat]
  const xp = 2 * (b.scene - 1) + 7
  return (
    <div className="vis vis-disha" data-active={active}>
      <div className="di-head">
        <span className="di-mast" lang="mr">
          दिशा
        </span>
        <span className="di-pills" aria-hidden="true">
          <span>5 day streak</span>
          <span>Level 3</span>
        </span>
      </div>
      <div className="di-player" aria-hidden="true">
        <span className="di-chip">
          <b>{b.scene}</b> {b.title}
        </span>
        <div className="di-flow">
          {BOXES.map((box, i) => (
            <i key={box} className={b.on.includes(i) ? 'on' : undefined}>
              {box}
            </i>
          ))}
          <span
            key={pos.beat}
            className="di-packet"
            style={{ '--from': at(b.from), '--to': at(b.to) } as CSSProperties}
          >
            {b.packet}
          </span>
        </div>
        <p className="di-cap">
          {b.text.split(' ').map((w, i) => (
            <span key={i} className={i < pos.word ? 'said' : i === pos.word ? 'now' : undefined}>
              {w}{' '}
            </span>
          ))}
        </p>
        <div className="di-segs">
          {Array.from({ length: SCENES }, (_, i) => (
            <i key={i} className={i + 1 < b.scene ? 'done' : i + 1 === b.scene ? 'now' : undefined} />
          ))}
        </div>
        <div className="di-controls">
          <span className="di-play">
            <svg width="18" height="18" viewBox="0 0 24 24">
              <path d={active ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5.5v13l10.5-6.5z'} fill="currentColor" />
            </svg>
          </span>
          <span>
            {b.scene} / {SCENES}
          </span>
          <span className="di-xp">+{xp} XP</span>
        </div>
      </div>
      <p className="vis-note">Sample lesson</p>
    </div>
  )
}
