import { Link } from 'react-router'
import { counts, moduleTitles } from '../content/counts.ts'
import { gaps, strengths } from '../content/role.ts'
import { phases, weeks } from '../content/roadmap.ts'
import TaskRow from '../components/TaskRow.tsx'
import { Meter } from '../components/ui.tsx'
import { usePageMeta } from '../lib/meta.ts'
import { allTasks, hoursLabel, pad, resources, totalHours, weeksOfPhase } from '../lib/content.ts'
import { countDone, useProgress } from '../lib/progress.ts'

const taskIds = allTasks.map((t) => t.id)

export default function Home() {
  usePageMeta(null)
  const p = useProgress()
  const doneAll = countDone(p, taskIds)
  const current = weeks.find((w) => w.tasks.some((t) => !p.done[t.id])) ?? weeks[weeks.length - 1]
  const started = doneAll > 0
  const left = current.tasks.filter((t) => !p.done[t.id])
  const weekDone = current.tasks.length - left.length

  return (
    <div className="page home">
      <section className="hero">
        <p className="kicker">A free 24-week course</p>
        <h1>
          From senior frontend developer to <span className="accent">Forward Deployed Engineer</span>
        </h1>
        <p className="lede">
          A week-by-week plan built from {counts.jobPosts} real FDE job posts at OpenAI, Anthropic, Palantir, Razorpay, Sarvam, DevRev and
          others. It starts from what you already do well (React, TypeScript, design systems, fintech) and fills the gaps the
          posts ask for: Python, APIs, data, cloud, LLM agents, evals and customer work.
        </p>
        <div className="hero-actions">
          <Link className="btn btn-primary" to={started ? `/roadmap#week-${current.n}` : '/role'}>
            {started ? `Continue week ${current.n}` : 'Start with the FDE role'}
          </Link>
          <Link className="btn" to="/roadmap">
            See the roadmap
          </Link>
        </div>
        <dl className="stats">
          <div>
            <dt>Weeks</dt>
            <dd>{weeks.length}</dd>
          </div>
          <div>
            <dt>Planned hours</dt>
            <dd>{Math.round(totalHours)}</dd>
          </div>
          <div>
            <dt>Free resources</dt>
            <dd>{resources.length}</dd>
          </div>
          <div>
            <dt>Projects</dt>
            <dd>{counts.capstones}</dd>
          </div>
          <div>
            <dt>Interview questions</dt>
            <dd>{counts.questions}</dd>
          </div>
          <div>
            <dt>Templates</dt>
            <dd>{counts.docs}</dd>
          </div>
        </dl>
      </section>

      <section className="card now-card" aria-labelledby="now-h">
        <div className="now-head">
          <div>
            <p className="kicker">{started ? 'Where you are' : 'Your first week'}</p>
            <h2 id="now-h">
              Week {pad(current.n)}: {current.title}
            </h2>
            <p className="muted">{current.focus}</p>
          </div>
          <Meter label="Whole course" value={doneAll} max={taskIds.length} compact />
        </div>
        {left.length > 0 ? (
          <ul className="tasks">
            {current.tasks.map((t) => (
              <TaskRow key={t.id} task={t} />
            ))}
          </ul>
        ) : (
          <p>Every task is done. Well done: keep applying and running mocks.</p>
        )}
        <p className="now-foot">
          <Link to={`/roadmap#week-${current.n}`}>
            Week {current.n} in the roadmap ({weekDone}/{current.tasks.length} done)
          </Link>
          <span className="muted">Deliverable: {current.deliverable}</span>
        </p>
      </section>

      <section className="section" aria-labelledby="phases-h">
        <div className="section-head">
          <h2 id="phases-h">Seven phases</h2>
          <Link to="/roadmap">Week by week</Link>
        </div>
        <ol className="phase-grid">
          {phases.map((phase) => {
            const ids = weeksOfPhase(phase).flatMap((w) => w.tasks.map((t) => t.id))
            const done = countDone(p, ids)
            const hours = weeksOfPhase(phase).reduce((s, w) => s + w.tasks.reduce((a, t) => a + t.hours, 0), 0)
            return (
              <li key={phase.id} className="phase-card">
                <Link to={`/roadmap#phase-${phase.n}`} className="phase-link">
                  <span className="phase-n">Phase {phase.n}</span>
                  <span className="phase-weeks">
                    Weeks {phase.weeks[0]} to {phase.weeks[1]} · {hoursLabel(hours)}
                  </span>
                  <span className="phase-title">{phase.title}</span>
                  <span className="phase-sum">{phase.summary}</span>
                  <span className="phase-bar" aria-hidden="true">
                    <span style={{ width: `${ids.length ? (done / ids.length) * 100 : 0}%` }} />
                  </span>
                  <span className="sr-only">
                    {done} of {ids.length} tasks done
                  </span>
                </Link>
              </li>
            )
          })}
        </ol>
      </section>

      <section className="section two-col" aria-label="Your starting point">
        <div className="card">
          <h2>What carries over</h2>
          <ul className="list">
            {strengths.slice(0, 5).map((s) => (
              <li key={s.skill}>
                <strong>{s.skill}.</strong> {s.detail}
              </li>
            ))}
          </ul>
        </div>
        <div className="card">
          <h2>What to build up</h2>
          <ol className="list">
            {gaps.slice(0, 6).map((g) => (
              <li key={g.skill}>
                <Link to={`/modules/${g.module}`}>
                  <strong>{g.skill}</strong>
                </Link>
                <span className="muted"> · {moduleTitles[g.module]}</span>
              </li>
            ))}
          </ol>
          <p>
            <Link to="/role">Why these, from the job posts</Link>
          </p>
        </div>
      </section>

      <section className="section" aria-labelledby="inside-h">
        <h2 id="inside-h">What's inside</h2>
        <ul className="feature-grid">
          <li>
            <Link to="/modules">
              <strong>{counts.modules} modules</strong>
              <span>Goals, concepts, exercises and a “done when” checklist for each skill.</span>
            </Link>
          </li>
          <li>
            <Link to="/projects">
              <strong>{counts.capstones} portfolio projects</strong>
              <span>Customer briefs, requirements, a demo script and a review rubric.</span>
            </Link>
          </li>
          <li>
            <Link to="/interview">
              <strong>Interview prep</strong>
              <span>How Palantir, OpenAI and Anthropic run FDE loops, plus {counts.questions} practice questions.</span>
            </Link>
          </li>
          <li>
            <Link to="/career">
              <strong>Resume and LinkedIn</strong>
              <span>How to pitch frontend experience for FDE roles, with outreach messages.</span>
            </Link>
          </li>
          <li>
            <Link to="/companies">
              <strong>Target companies</strong>
              <span>FDE teams in India and remote, sorted by how well they fit you.</span>
            </Link>
          </li>
          <li>
            <Link to="/docs">
              <strong>{counts.docs} templates</strong>
              <span>Discovery guide, scoping doc, eval plan, runbook, STAR bank, tracker.</span>
            </Link>
          </li>
        </ul>
      </section>
    </div>
  )
}
