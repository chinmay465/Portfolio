import { useEffect, useState } from 'react'

// The course's seven phases, with the weeks each one covers.
const PHASES = [
  { title: 'Python and backend APIs', weeks: [1, 4] },
  { title: 'SQL and data', weeks: [5, 7] },
  { title: 'Cloud and deployment', weeks: [8, 9] },
  { title: 'LLM apps, agents, RAG and evals', weeks: [10, 14] },
  { title: 'System design', weeks: [15, 17] },
  { title: 'FDE craft and field capstone', weeks: [18, 20] },
  { title: 'Interviews and applications', weeks: [21, 24] },
] as const
const TOTAL_WEEKS = 24

// Seven markers on a path that climbs from bottom left toward the goal at top right.
const POINTS: [number, number][] = [
  [22, 158],
  [68, 140],
  [112, 146],
  [156, 112],
  [198, 116],
  [240, 80],
  [280, 64],
]
const GOAL: [number, number] = [304, 24]
const line = (pts: [number, number][]) => pts.map(([x, y]) => `${x},${y}`).join(' ')

/** Disha: a path of seven phase markers fills in one by one, climbing toward the FDE role. */
export default function DishaVisual({ active }: { active: boolean }) {
  const [at, setAt] = useState(1)
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setAt((x) => (x >= PHASES.length - 1 ? 0 : x + 1)), 1600)
    return () => clearInterval(t)
  }, [active])

  const phase = PHASES[at]
  const week = phase.weeks[1]
  return (
    <div className="vis vis-disha" data-active={active}>
      <div className="di-head">
        <span className="di-mast">दिशा</span>
        <span className="di-week">
          Week {String(week).padStart(2, '0')} / {TOTAL_WEEKS}
        </span>
      </div>
      <svg className="di-path" viewBox="0 0 320 180" aria-hidden="true">
        <polyline className="di-track" points={line([...POINTS, GOAL])} />
        <polyline className="di-done" points={line(POINTS.slice(0, at + 1))} />
        {POINTS.map(([x, y], i) => (
          <g key={i} className={i < at ? 'di-mark done' : i === at ? 'di-mark now' : 'di-mark'}>
            {i === at && <circle className="di-pulse" cx={x} cy={y} r="9" />}
            <circle cx={x} cy={y} r="7" />
            <text x={x} y={y + 22} textAnchor="middle">
              {i + 1}
            </text>
          </g>
        ))}
        <path
          className="di-goal"
          d={`M${GOAL[0]} ${GOAL[1] - 10} L${GOAL[0] + 3} ${GOAL[1] - 3} L${GOAL[0] + 10} ${GOAL[1]} L${GOAL[0] + 3} ${GOAL[1] + 3} L${GOAL[0]} ${GOAL[1] + 10} L${GOAL[0] - 3} ${GOAL[1] + 3} L${GOAL[0] - 10} ${GOAL[1]} L${GOAL[0] - 3} ${GOAL[1] - 3} Z`}
        />
      </svg>
      <div className="di-phase" key={at} aria-hidden="true">
        <span>
          Phase {at + 1} · Weeks {phase.weeks[0]} to {phase.weeks[1]}
        </span>
        <strong>{phase.title}</strong>
      </div>
    </div>
  )
}
