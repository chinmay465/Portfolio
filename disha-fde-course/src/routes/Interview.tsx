import { useEffect } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { decompositionFramework, loops, mockPlan, questions } from '../content/interview.ts'
import { counts } from '../content/counts.ts'
import type { QuestionKind } from '../content/types.ts'
import { Check, Meter, PageHead, Section } from '../components/ui.tsx'
import { usePageMeta } from '../lib/meta.ts'
import { countDone, useProgress } from '../lib/progress.ts'

const kinds: { id: QuestionKind; label: string }[] = [
  { id: 'decomposition', label: 'Decomposition' },
  { id: 'coding', label: 'Coding' },
  { id: 'system-design', label: 'System design' },
  { id: 'llm', label: 'LLM depth' },
  { id: 'customer', label: 'Customer scenarios' },
  { id: 'behavioral', label: 'Behavioural' },
]

export default function Interview() {
  usePageMeta('Interview prep', `How FDE interview loops work at Palantir, OpenAI and Anthropic, a decomposition framework and ${counts.questions} practice questions.`)
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const kind = (params.get('kind') ?? '') as QuestionKind | ''
  const openId = params.get('q')
  const p = useProgress()
  const list = questions.filter((q) => !kind || q.kind === kind)
  const ids = questions.map((q) => `q:${q.id}`)

  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [location.hash])

  return (
    <div className="page">
      <PageHead
        kicker="Interview prep"
        title="How FDE loops work, and how to practise"
        lede="FDE loops test more than coding. Expect a decomposition or case round, practical coding on messy problems, system design with LLMs in it, and a lot of judgement about customers. The round descriptions below come from public interview guides; companies change them, so ask your recruiter for the current loop."
      />

      <Section id="loops" title="Reported loops">
        <div className="loop-grid">
          {loops.map((loop) => (
            <article key={loop.company} className="card loop">
              <h3>{loop.company}</h3>
              <ol className="rounds">
                {loop.rounds.map((r) => (
                  <li key={r.name}>
                    <strong>{r.name}</strong>
                    <span>{r.what}</span>
                  </li>
                ))}
              </ol>
              <h4>Tips</h4>
              <ul className="list">
                {loop.tips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
              <p className="small">
                <a href={loop.sourceUrl} target="_blank" rel="noopener noreferrer">
                  Source<span className="sr-only"> for {loop.company} (opens in a new tab)</span>
                </a>
              </p>
            </article>
          ))}
        </div>
      </Section>

      <Section id="decomposition" title="A framework for decomposition rounds">
        <ol className="framework">
          {decompositionFramework.map((s) => (
            <li key={s.step}>
              <strong>{s.step}</strong>
              <p>{s.detail}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="questions" title="Practice questions" aside={<Meter label="Practised" value={countDone(p, ids)} max={ids.length} compact />}>
        <div className="kind-tabs" role="group" aria-label="Filter by round">
          <button type="button" className={!kind ? 'is-on' : undefined} aria-pressed={!kind} onClick={() => setParams({}, { replace: true })}>
            All ({questions.length})
          </button>
          {kinds.map((k) => (
            <button
              key={k.id}
              type="button"
              className={kind === k.id ? 'is-on' : undefined}
              aria-pressed={kind === k.id}
              onClick={() => setParams({ kind: k.id }, { replace: true })}
            >
              {k.label} ({questions.filter((q) => q.kind === k.id).length})
            </button>
          ))}
        </div>
        <p className="muted small">
          Try each question out loud for 20 to 40 minutes before opening the approach. Tick it once you've practised it.
        </p>
        <ol className="questions">
          {list.map((q) => (
            <li key={q.id} id={q.id} className="question">
              <details open={openId === q.id}>
                <summary>
                  <span className={`tag tag-q-${q.kind}`}>{kinds.find((k) => k.id === q.kind)?.label}</span>
                  <span className="question-prompt">{q.prompt}</span>
                  {q.seenAt && <span className="muted small">{q.seenAt}</span>}
                </summary>
                <div className="question-body">
                  <h4>Approach</h4>
                  <ol className="list">
                    {q.approach.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                  <div className="two-col">
                    <div>
                      <h4>What they listen for</h4>
                      <ul className="list list-plus">
                        {q.signals.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4>Traps</h4>
                      <ul className="list list-warn">
                        {q.traps.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </details>
              <Check id={`q:${q.id}`} label={`Practised: ${q.prompt}`} className="question-check">
                <span>Practised</span>
              </Check>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="mocks" title="Mock interviews, weeks 21 to 24">
        <ol className="list">
          {mockPlan.map((m) => (
            <li key={m.week}>
              <strong>
                <Link to={`/roadmap#week-${m.week}`}>Week {m.week}:</Link>
              </strong>{' '}
              {m.plan}
            </li>
          ))}
        </ol>
        <p>
          <Link to="/docs/interview-prep-checklist">Interview prep checklist</Link> · <Link to="/docs/star-story-bank">STAR story bank</Link>
        </p>
      </Section>
    </div>
  )
}
