import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { phases, weeks } from '../content/roadmap.ts'
import TaskRow from '../components/TaskRow.tsx'
import { PageHead } from '../components/ui.tsx'
import { usePageMeta } from '../lib/meta.ts'
import { capstones } from '../content/capstones.ts'
import { hoursLabel, pad, totalHours, weeksOfPhase } from '../lib/content.ts'
import { moduleById } from '../lib/modules.ts'
import { countDone, progress, useProgress } from '../lib/progress.ts'

export default function Roadmap() {
  usePageMeta('Roadmap', 'The 24-week roadmap from senior frontend developer to Forward Deployed Engineer, phase by phase and week by week.')
  const p = useProgress()
  const location = useLocation()
  const current = weeks.find((w) => w.tasks.some((t) => !p.done[t.id]))?.n ?? weeks.length
  const [open, setOpen] = useState<Set<number>>(() => new Set([current]))

  const [seenHash, setSeenHash] = useState('')
  if (location.hash !== seenHash) {
    setSeenHash(location.hash)
    const m = location.hash.match(/^#week-(\d+)$/)
    if (m) setOpen((s) => new Set(s).add(Number(m[1])))
  }

  useEffect(() => {
    if (location.hash) {
      const el = document.getElementById(location.hash.slice(1))
      if (el) requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }))
    }
  }, [location.hash])

  const toggle = (n: number) =>
    setOpen((s) => {
      const next = new Set(s)
      if (next.has(n)) next.delete(n)
      else next.add(n)
      return next
    })

  return (
    <div className="page">
      <PageHead
        kicker="Roadmap"
        title="24 weeks, seven phases"
        lede={`About ${Math.round(totalHours)} hours in total, close to 12 a week next to a full-time job. Tick tasks as you go: your progress stays in this browser. Two or three coding problems a week run through the whole plan.`}
      >
        <div className="head-actions">
          <button type="button" className="btn btn-small" onClick={() => setOpen(new Set(weeks.map((w) => w.n)))}>
            Expand all
          </button>
          <button type="button" className="btn btn-small" onClick={() => setOpen(new Set())}>
            Collapse all
          </button>
          <Link className="btn btn-small" to="/docs/study-plan">
            Printable plan
          </Link>
        </div>
      </PageHead>

      <nav className="phase-jump" aria-label="Jump to phase">
        {phases.map((ph) => (
          <a key={ph.id} href={`#phase-${ph.n}`}>
            {ph.n}. {ph.title}
          </a>
        ))}
      </nav>

      {phases.map((phase) => {
        const phaseWeeks = weeksOfPhase(phase)
        const ids = phaseWeeks.flatMap((w) => w.tasks.map((t) => t.id))
        const phaseCaps = capstones.filter((c) => c.phase === phase.n)
        return (
          <section key={phase.id} id={`phase-${phase.n}`} className="phase" aria-labelledby={`phase-${phase.n}-h`}>
            <header className="phase-head">
              <p className="kicker">
                Phase {phase.n} · Weeks {phase.weeks[0]} to {phase.weeks[1]} · {countDone(p, ids)}/{ids.length} tasks
              </p>
              <h2 id={`phase-${phase.n}-h`}>{phase.title}</h2>
              <p>{phase.summary}</p>
              <p className="outcome">
                <strong>Outcome:</strong> {phase.outcome}
              </p>
              {phaseCaps.length > 0 && (
                <p className="muted">
                  Projects:{' '}
                  {phaseCaps.map((c, i) => (
                    <span key={c.id}>
                      {i > 0 && ', '}
                      <Link to={`/projects/${c.id}`}>{c.title}</Link>
                    </span>
                  ))}
                </p>
              )}
            </header>
            <ol className="weeks">
              {phaseWeeks.map((w) => {
                const wIds = w.tasks.map((t) => t.id)
                const done = countDone(p, wIds)
                const isOpen = open.has(w.n)
                const hours = w.tasks.reduce((s, t) => s + t.hours, 0)
                const complete = done === wIds.length
                return (
                  <li key={w.n} id={`week-${w.n}`} className={`week ${complete ? 'is-complete' : ''} ${w.n === current ? 'is-current' : ''}`}>
                    <h3 className="week-h">
                      <button type="button" aria-expanded={isOpen} aria-controls={`week-${w.n}-body`} onClick={() => toggle(w.n)} className="week-toggle">
                        <span className="week-n">Week {pad(w.n)}</span>
                        <span className="week-title">{w.title}</span>
                        <span className="week-meta">
                          {done}/{wIds.length} · {hoursLabel(hours)}
                          {w.n === current && !complete && <span className="badge">Now</span>}
                          {complete && <span className="badge badge-done">Done</span>}
                        </span>
                      </button>
                    </h3>
                    <div id={`week-${w.n}-body`} className="week-body" hidden={!isOpen}>
                      <p className="week-focus">{w.focus}</p>
                      <p className="week-modules">
                        {w.moduleIds.map((id) => (
                          <Link key={id} to={`/modules/${id}`} className="pill">
                            {moduleById.get(id)?.title ?? id}
                          </Link>
                        ))}
                      </p>
                      <ul className="tasks">
                        {w.tasks.map((t) => (
                          <TaskRow key={t.id} task={t} />
                        ))}
                      </ul>
                      <p className="deliverable">
                        <strong>By the end of the week:</strong> {w.deliverable}
                      </p>
                      <button type="button" className="btn btn-small" onClick={() => progress.setMany(wIds, !complete)}>
                        {complete ? 'Mark week as not done' : 'Mark whole week done'}
                      </button>
                    </div>
                  </li>
                )
              })}
            </ol>
          </section>
        )
      })}
    </div>
  )
}
