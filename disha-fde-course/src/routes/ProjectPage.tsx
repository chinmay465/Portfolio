import { Link, useParams } from 'react-router'
import { capstones } from '../content/capstones.ts'
import { Check, Meter, PageHead, Section } from '../components/ui.tsx'
import { usePageMeta } from '../lib/meta.ts'
import { hoursLabel, weeksLinking } from '../lib/content.ts'
import { capstoneById, planHours } from '../lib/capstones.ts'
import { countDone, useProgress } from '../lib/progress.ts'
import NotFound from './NotFound.tsx'

export default function ProjectPage() {
  const { id } = useParams()
  const c = id ? capstoneById.get(id) : undefined
  usePageMeta(c ? c.title : 'Project not found', c?.signal)
  const p = useProgress()
  if (!c) return <NotFound />

  const index = capstones.findIndex((x) => x.id === c.id)
  const next = capstones[index + 1]
  const ids = c.requirements.map((_, k) => `c:${c.id}:${k}`)
  const plan = planHours(c)
  const wks = weeksLinking(`/projects/${c.id}`)

  return (
    <div className="page project-page">
      <PageHead kicker={`Project ${index + 1} of ${capstones.length} · Phase ${c.phase}`} title={c.title}>
        <div className="chips">
          {c.stack.map((s) => (
            <span key={s} className="chip">
              {s}
            </span>
          ))}
        </div>
        <Meter label="Requirements done" value={countDone(p, ids)} max={ids.length} compact />
      </PageHead>

      <blockquote className="brief">
        <p className="kicker">The customer's brief</p>
        <p>{c.customerBrief}</p>
      </blockquote>

      <Section id="signal" title="Why hiring managers care">
        <p>{c.signal}</p>
      </Section>

      <Section id="time" title="Time">
        <p>
          The roadmap gives this project about <strong>{hoursLabel(plan)}</strong>
          {wks.length > 0 && (
            <>
              {' '}
              across{' '}
              {wks.map((n, i) => (
                <span key={n}>
                  {i > 0 && ', '}
                  <Link to={`/roadmap#week-${n}`}>week {n}</Link>
                </span>
              ))}
            </>
          )}
          . Doing every requirement well takes closer to <strong>{hoursLabel(c.hours)}</strong>. If you run short, ship the first
          requirements properly and list the rest in your README under “Next steps”: scoping honestly is part of the job.
        </p>
      </Section>

      <Section id="requirements" title="Requirements">
        <ul className="tasks">
          {c.requirements.map((r, k) => (
            <li key={r} className="task">
              <Check id={`c:${c.id}:${k}`} label={r} />
            </li>
          ))}
        </ul>
      </Section>

      <Section id="stretch" title="Stretch goals">
        <ul className="list">
          {c.stretch.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </Section>

      <div className="two-col">
        <Section id="demo" title="Five-minute demo">
          <ol className="list">
            {c.demo.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <p>
            <Link to="/docs/demo-script-template">Demo script template</Link>
          </p>
        </Section>
        <Section id="rubric" title="Review rubric">
          <ul className="list list-plus">
            {c.rubric.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </Section>
      </div>

      <nav className="pager" aria-label="Projects">
        <Link to="/projects" className="pager-prev">
          <span className="muted">Back to</span>
          All projects
        </Link>
        {next && (
          <Link to={`/projects/${next.id}`} className="pager-next">
            <span className="muted">Next</span>
            {next.title}
          </Link>
        )}
      </nav>
    </div>
  )
}
