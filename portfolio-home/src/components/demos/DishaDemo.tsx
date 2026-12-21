import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { CODE, LESSON_TASK, OUTPUT, QUIZ, SOLUTION, STARTING_DONE, WEEKS } from './dishaData'

type View = 'roadmap' | 'lesson'

const VIEWS: { id: View; label: string; path: string }[] = [
  { id: 'roadmap', label: 'Roadmap', path: 'roadmap' },
  { id: 'lesson', label: 'Lesson', path: 'rag/cosine-similarity' },
]

const MODULES = ['Python', 'Backend and APIs', 'SQL and data', 'LLM apps and agents', 'RAG', 'Evals', 'FDE craft']

const TASK_COUNT = WEEKS.reduce((n, w) => n + w.tasks.length, 0)

// ------------------------------------------------------------------ code

const TOKENS = /(#.*$)|("[^"]*")|\b(import|def|return|for|in|lambda|True|False)\b|\b(\d+(?:\.\d+)?)\b/gm
const TOKEN_CLASS = ['dd-c', 'dd-s', 'dd-k', 'dd-n']

/** A small Python highlighter: comments, strings, keywords and numbers. */
function highlight(src: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  for (const m of src.matchAll(TOKENS)) {
    const at = m.index ?? 0
    if (at > last) out.push(src.slice(last, at))
    const kind = [1, 2, 3, 4].find((g) => m[g] !== undefined) ?? 1
    out.push(
      <span key={at} className={TOKEN_CLASS[kind - 1]}>
        {m[0]}
      </span>,
    )
    last = at + m[0].length
  }
  out.push(src.slice(last))
  return out
}

function Code({ src, label }: { src: string; label: string }) {
  return (
    <pre className="dd-code" aria-label={label} tabIndex={0}>
      <code>{highlight(src)}</code>
    </pre>
  )
}

// ------------------------------------------------------------------ demo

/**
 * A working miniature of Disha on sample content: tick roadmap tasks, read one
 * lesson, run its example, open the solution and take the quiz. Code output is
 * worked out ahead of time; nothing is downloaded or sent anywhere.
 */
export default function DishaDemo({ reduced }: { reduced: boolean }) {
  const [view, setView] = useState<View>('roadmap')
  const [done, setDone] = useState<Set<string>>(() => new Set(STARTING_DONE))
  const [run, setRun] = useState<'idle' | 'running' | 'done'>('idle')
  const [solution, setSolution] = useState(false)
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [checked, setChecked] = useState(false)
  const [best, setBest] = useState<number | null>(null)

  const heading = useRef<HTMLHeadingElement>(null)
  const moved = useRef(false)
  const runTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const solutionId = useId()

  // Focus the new view's heading after a move, but never on first load.
  useEffect(() => {
    if (moved.current) heading.current?.focus()
  }, [view])
  useEffect(() => () => clearTimeout(runTimer.current), [])

  const go = (next: View) => {
    moved.current = true
    setView(next)
  }

  const toggle = (id: string) =>
    setDone((d) => {
      const n = new Set(d)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  const runCode = () => {
    clearTimeout(runTimer.current)
    if (reduced) {
      setRun('done')
      return
    }
    setRun('running')
    runTimer.current = setTimeout(() => setRun('done'), 450)
  }

  const score = QUIZ.filter((q) => answers[q.id] === q.answer).length
  const allAnswered = QUIZ.every((q) => answers[q.id] !== undefined)
  const check = () => {
    setChecked(true)
    setBest((b) => (b === null ? score : Math.max(b, score)))
  }
  const answer = (q: string, i: number) => {
    setAnswers((a) => ({ ...a, [q]: i }))
    setChecked(false)
  }

  const count = done.size
  const pct = Math.round((count / TASK_COUNT) * 100)
  const lessonDone = done.has(LESSON_TASK)
  const path = VIEWS.find((v) => v.id === view)!.path

  const roadmap = (
    <>
      <h3 ref={heading} tabIndex={-1} className="dd-h">
        Your roadmap
      </h3>
      <p className="dd-sub">24 weeks, about 295 hours. Two of them, as a sample.</p>
      <div className="dd-meter">
        <div
          className="dd-meter-track"
          role="progressbar"
          aria-label="Roadmap progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-valuetext={`${count} of ${TASK_COUNT} tasks done`}
        >
          <span style={{ width: `${pct}%` }} />
        </div>
        <span className="dd-meter-text">
          {count} of {TASK_COUNT} tasks done · {pct}%
        </span>
      </div>
      {WEEKS.map((w) => {
        const ticked = w.tasks.filter((t) => done.has(t.id)).length
        return (
          <section key={w.n} className="dd-week" aria-labelledby={`dd-week-${w.n}`}>
            <header>
              <h4 id={`dd-week-${w.n}`}>
                Week {w.n} · {w.title}
              </h4>
              <span>
                {w.hours} h · {ticked}/{w.tasks.length}
              </span>
            </header>
            <ul>
              {w.tasks.map((t) => (
                <li key={t.id} className={done.has(t.id) ? 'done' : undefined}>
                  <label>
                    <input type="checkbox" checked={done.has(t.id)} onChange={() => toggle(t.id)} />
                    <span>{t.title}</span>
                  </label>
                  {t.lesson && (
                    <button type="button" className="dd-link" onClick={() => go('lesson')}>
                      Open lesson
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </>
  )

  const lesson = (
    <>
      <p className="dd-crumb">RAG · Lesson 3 of 9 · 25 min</p>
      <h3 ref={heading} tabIndex={-1} className="dd-h">
        Cosine similarity
      </h3>
      <p>
        An embedding turns a piece of text into a list of numbers, a vector. Texts about the same thing end up pointing
        in a similar direction. Cosine similarity measures that: the dot product of two vectors divided by both of their
        lengths. It runs from -1 to 1, and 1 means the same direction.
      </p>
      <p>Here a customer asks about a refund. Which help article is closest?</p>

      <div className="dd-runner">
        <div className="dd-runner-bar">
          <span>Python</span>
          <button type="button" className="dd-btn" onClick={runCode} disabled={run === 'running'}>
            {run === 'running' ? 'Running' : run === 'done' ? 'Run again' : 'Run'}
          </button>
        </div>
        <Code src={CODE} label="Example code" />
        {run !== 'idle' && (
          <div className="dd-out" role="region" aria-label="Output">
            <pre>{run === 'running' ? 'Starting Python…' : OUTPUT}</pre>
          </div>
        )}
      </div>
      <p className="dd-note">Output is simulated here. The real course runs this in your browser.</p>

      <h4 className="dd-h4">Exercise</h4>
      <p>
        Write <code>top_k(query, docs, k)</code> that returns the names of the <code>k</code> closest documents, best
        first.
      </p>
      <button
        type="button"
        className="dd-btn dd-btn-ghost"
        aria-expanded={solution}
        aria-controls={solutionId}
        onClick={() => setSolution((s) => !s)}
      >
        {solution ? 'Hide solution' : 'Show solution'}
      </button>
      <div id={solutionId}>{solution && <Code src={SOLUTION} label="Solution" />}</div>

      <h4 className="dd-h4">Quiz</h4>
      <form
        className="dd-quiz"
        onSubmit={(e) => {
          e.preventDefault()
          check()
        }}
      >
        {QUIZ.map((q, n) => {
          const right = answers[q.id] === q.answer
          return (
            <fieldset key={q.id}>
              <legend>
                {n + 1}. {q.text}
              </legend>
              {q.options.map((o, i) => (
                <label key={o}>
                  <input
                    type="radio"
                    name={`dd-${q.id}`}
                    checked={answers[q.id] === i}
                    onChange={() => answer(q.id, i)}
                  />
                  {o}
                </label>
              ))}
              {checked && (
                <p className={right ? 'dd-right' : 'dd-wrong'}>
                  {right ? 'Right.' : 'Not quite.'} {q.why}
                </p>
              )}
            </fieldset>
          )
        })}
        <div className="dd-quiz-foot">
          <button type="submit" className="dd-btn" disabled={!allAnswered}>
            Check answers
          </button>
          <span role="status">
            {checked ? `${score} of ${QUIZ.length} correct` : ''}
            {best !== null && ` · best ${best} of ${QUIZ.length}`}
          </span>
        </div>
      </form>

      <button type="button" className="dd-btn dd-done" aria-pressed={lessonDone} onClick={() => toggle(LESSON_TASK)}>
        {lessonDone ? 'Lesson done' : 'Mark lesson done'}
      </button>
    </>
  )

  return (
    <div className="dd" role="region" aria-label="Disha, interactive demo with sample lessons" data-reduced={reduced}>
      <div className="dd-window">
        <div className="dd-bar" aria-hidden="true">
          <i />
          <i />
          <i />
          <span>disha / {path}</span>
        </div>
        <div className="dd-app">
          <nav className="dd-nav" aria-label="Disha">
            <strong className="dd-brand">
              <span lang="mr">दिशा</span> Disha
            </strong>
            {VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-current={view === v.id ? 'page' : undefined}
                onClick={() => go(v.id)}
              >
                {v.label}
              </button>
            ))}
            <ul className="dd-modules" aria-label="Some of the 11 modules">
              {MODULES.map((m) => (
                <li key={m} className={m === 'RAG' ? 'on' : undefined}>
                  {m}
                </li>
              ))}
            </ul>
          </nav>
          <div className="dd-main" key={view}>
            {view === 'roadmap' ? roadmap : lesson}
          </div>
        </div>
      </div>
    </div>
  )
}
