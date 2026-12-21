import { Link } from 'react-router'
import { modules } from '../content/modules.ts'
import { PageHead } from '../components/ui.tsx'
import { usePageMeta } from '../lib/meta.ts'
import { moduleCheckIds, resourcesForModule, weeksForModule } from '../lib/modules.ts'
import { countDone, useProgress } from '../lib/progress.ts'

export default function Modules() {
  usePageMeta('Modules', 'Eleven modules covering Python, backend APIs, SQL, cloud, LLM apps, RAG, evals, system design, FDE craft, interviews and fintech.')
  const p = useProgress()
  return (
    <div className="page">
      <PageHead
        kicker="Modules"
        title="The skills, one module each"
        lede="Each module says why FDE teams care, what you already know from frontend work, the concepts in order, hands-on exercises, a “done when” checklist and the best free links."
      />
      <ol className="module-grid">
        {modules.map((m, i) => {
          const ids = moduleCheckIds(m)
          const done = countDone(p, ids)
          const wks = weeksForModule(m.id)
          return (
            <li key={m.id} className="module-card">
              <Link to={`/modules/${m.id}`}>
                <span className="module-n">{String(i + 1).padStart(2, '0')}</span>
                <span className="module-title">{m.title}</span>
                <span className="module-sum">{m.summary}</span>
                <span className="module-meta">
                  {wks.length > 0 && <span>Weeks {wks.length > 1 ? `${wks[0]} to ${wks[wks.length - 1]}` : wks[0]}</span>}
                  <span>{m.concepts.length} concepts</span>
                  <span>{m.exercises.length} exercises</span>
                  <span>{resourcesForModule(m).length} links</span>
                </span>
                <span className="phase-bar" aria-hidden="true">
                  <span style={{ width: `${ids.length ? (done / ids.length) * 100 : 0}%` }} />
                </span>
                <span className="sr-only">
                  {done} of {ids.length} checks done
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
