import { Link } from 'react-router'
import { capstones } from '../content/capstones.ts'
import { phases } from '../content/roadmap.ts'
import { PageHead } from '../components/ui.tsx'
import { usePageMeta } from '../lib/meta.ts'
import { hoursLabel } from '../lib/content.ts'
import { planHours } from '../lib/capstones.ts'
import { countDone, useProgress } from '../lib/progress.ts'

export default function Projects() {
  usePageMeta('Projects', 'Seven portfolio projects for an FDE transition, each with a customer brief, requirements, a demo script and a review rubric.')
  const p = useProgress()
  return (
    <div className="page">
      <PageHead
        kicker="Projects"
        title="Seven projects that look like FDE work"
        lede="Each one starts from a short brief written by a fictional practice customer, so you practise the real job: understand the ask, build it to production standard, demo it and hand it over. Together they make the portfolio you'll point hiring managers to."
      />
      <ol className="project-list">
        {capstones.map((c, i) => {
          const ids = c.requirements.map((_, k) => `c:${c.id}:${k}`)
          const done = countDone(p, ids)
          const phase = phases.find((ph) => ph.n === c.phase)
          return (
            <li key={c.id} className="project-card">
              <Link to={`/projects/${c.id}`}>
                <span className="kicker">
                  Project {i + 1} · Phase {c.phase}
                  {phase ? `: ${phase.title}` : ''}
                </span>
                <span className="project-title">{c.title}</span>
                <span className="project-signal">{c.signal}</span>
                <span className="chips">
                  {c.stack.slice(0, 6).map((s) => (
                    <span key={s} className="chip">
                      {s}
                    </span>
                  ))}
                </span>
                <span className="module-meta">
                  <span>{hoursLabel(planHours(c))} in the plan</span>
                  <span>
                    {done}/{ids.length} requirements
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
