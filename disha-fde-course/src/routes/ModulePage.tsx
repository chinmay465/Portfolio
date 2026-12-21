import { Link, useParams } from 'react-router'
import { modules } from '../content/modules.ts'
import type { ModuleId } from '../content/types.ts'
import { Check, Meter, PageHead, ResourceItem, Section } from '../components/ui.tsx'
import { usePageMeta } from '../lib/meta.ts'
import { hoursLabel } from '../lib/content.ts'
import { moduleById, moduleCheckIds, resourcesForModule, weeksForModule } from '../lib/modules.ts'
import { countDone, useProgress } from '../lib/progress.ts'
import NotFound from './NotFound.tsx'

export default function ModulePage() {
  const { id } = useParams()
  const m = moduleById.get(id as ModuleId)
  usePageMeta(m ? m.title : 'Module not found', m?.summary)
  const p = useProgress()
  if (!m) return <NotFound />

  const index = modules.findIndex((x) => x.id === m.id)
  const prev = modules[index - 1]
  const next = modules[index + 1]
  const list = resourcesForModule(m)
  const wks = weeksForModule(m.id)
  const ids = moduleCheckIds(m)

  return (
    <div className="page module-page">
      <PageHead kicker={`Module ${index + 1} of ${modules.length}`} title={m.title} lede={m.summary}>
        <p className="muted">
          {wks.length > 0 && (
            <>
              Studied in{' '}
              {wks.map((n, i) => (
                <span key={n}>
                  {i > 0 && ', '}
                  <Link to={`/roadmap#week-${n}`}>week {n}</Link>
                </span>
              ))}
              .
            </>
          )}
        </p>
        <Meter label="Exercises and checks done" value={countDone(p, ids)} max={ids.length} compact />
      </PageHead>

      <div className="module-layout">
        <div className="module-main">
          <Section id="why" title="Why FDEs need this">
            <p>{m.whyFde}</p>
          </Section>

          <Section id="known" title="What you already know">
            <ul className="list list-plus">
              {m.youAlreadyKnow.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </Section>

          <Section id="goals" title="By the end you can">
            <ul className="list">
              {m.goals.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
          </Section>

          <Section id="concepts" title="Concepts, in order">
            <ol className="concepts">
              {m.concepts.map((c) => (
                <li key={c.title}>
                  <strong>{c.title}</strong>
                  <p>{c.detail}</p>
                </li>
              ))}
            </ol>
          </Section>

          <Section id="exercises" title="Exercises">
            <ol className="exercises">
              {m.exercises.map((x) => (
                <li key={x.id} className="exercise">
                  <Check id={`x:${x.id}`} label={x.title}>
                    <span className="exercise-title">{x.title}</span>
                    <span className="task-hours">{hoursLabel(x.hours)}</span>
                  </Check>
                  <p>{x.brief}</p>
                </li>
              ))}
            </ol>
          </Section>

          <Section id="pitfalls" title="Common mistakes">
            <ul className="list list-warn">
              {m.pitfalls.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </Section>

          <Section id="done" title="You're done when">
            <ul className="tasks">
              {m.checkpoint.map((line, i) => (
                <li key={line} className="task">
                  <Check id={`k:${m.id}:${i}`} label={line} />
                </li>
              ))}
            </ul>
          </Section>
        </div>

        <aside className="module-aside" aria-labelledby="reading-h">
          <h2 id="reading-h">Free resources</h2>
          <p className="muted small">Best first. Tick what you've finished.</p>
          <ul className="resources">
            {list.map((r) => (
              <ResourceItem key={r.id} resource={r} showModule={r.module !== m.id ? moduleById.get(r.module)?.title : undefined} />
            ))}
          </ul>
        </aside>
      </div>

      <nav className="pager" aria-label="Modules">
        {prev ? (
          <Link to={`/modules/${prev.id}`} className="pager-prev">
            <span className="muted">Previous</span>
            {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link to={`/modules/${next.id}`} className="pager-next">
            <span className="muted">Next</span>
            {next.title}
          </Link>
        ) : (
          <Link to="/projects" className="pager-next">
            <span className="muted">Next</span>
            Projects
          </Link>
        )}
      </nav>
    </div>
  )
}
