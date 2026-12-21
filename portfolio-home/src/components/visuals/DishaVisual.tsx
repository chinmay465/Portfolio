import { useEffect, useState } from 'react'

const WEEKS = 24

// A walk through the roadmap: the week, its module, one lesson and an example it runs.
const STEPS = [
  { week: 2, module: 'Python', lesson: 'Comprehensions', code: '[n * n for n in range(4)]', out: '[0, 1, 4, 9]' },
  { week: 6, module: 'SQL and data', lesson: 'Grouping', sql: true, code: "SELECT count(*) FROM invoices WHERE status = 'paid'", out: '128' },
  { week: 10, module: 'LLM apps and agents', lesson: 'The tool-use loop', code: 'reply.stop_reason', out: "'tool_use'" },
  { week: 13, module: 'RAG', lesson: 'Cosine similarity', code: 'round(cosine(query, doc), 3)', out: '0.984' },
  { week: 16, module: 'Evals', lesson: 'Precision at k', code: 'precision_at_k([1, 0, 1, 1, 0], 5)', out: '0.6' },
  { week: 21, module: 'Interview prep', lesson: 'Two pointers', code: 'two_sum([2, 7, 11, 15], 9)', out: '(0, 1)' },
]

/** Disha's roadmap filling up week by week, with the lesson of the moment and its example's output. */
export default function DishaVisual({ active }: { active: boolean }) {
  const [i, setI] = useState(3)
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setI((n) => (n + 1) % STEPS.length), 1800)
    return () => clearInterval(t)
  }, [active])

  const step = STEPS[i]
  return (
    <div className="vis vis-disha" data-active={active}>
      <div className="di-head">
        <span className="di-mast" lang="mr">
          दिशा
        </span>
        <span className="di-week">
          Week {step.week} of {WEEKS}
        </span>
      </div>
      <div className="di-weeks" aria-hidden="true">
        {Array.from({ length: WEEKS }, (_, w) => (
          <i key={w} className={w + 1 < step.week ? 'done' : w + 1 === step.week ? 'now' : undefined} />
        ))}
      </div>
      <div className="di-card" key={step.lesson} aria-hidden="true">
        <span className="di-module">{step.module}</span>
        <strong>{step.lesson}</strong>
        <pre className="di-run">
          <span>
            {'sql' in step ? 'sql> ' : '>>> '}
            {step.code}
          </span>
          <span className="di-out">{step.out}</span>
        </pre>
        <span className="di-quiz">
          Quiz <i className="ok" /> <i className="ok" /> <i />
        </span>
      </div>
      <p className="vis-note">Sample lessons</p>
    </div>
  )
}
