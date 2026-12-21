import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { capstones } from '../content/capstones.ts'
import { questions } from '../content/interview.ts'
import { modules } from '../content/modules.ts'
import { phases } from '../content/roadmap.ts'
import { Meter, PageHead, Section } from '../components/ui.tsx'
import { usePageMeta } from '../lib/meta.ts'
import { allTasks, resources, weeksOfPhase } from '../lib/content.ts'
import { moduleCheckIds } from '../lib/modules.ts'
import { countDone, parseProgress, progress, useProgress } from '../lib/progress.ts'

export default function Progress() {
  usePageMeta('Your progress', 'Your progress through the Disha FDE course, with backup and restore.')
  const p = useProgress()
  const file = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const taskIds = allTasks.map((t) => t.id)
  const doneTasks = countDone(p, taskIds)
  const doneHours = allTasks.filter((t) => p.done[t.id]).reduce((s, t) => s + t.hours, 0)
  const totalHours = allTasks.reduce((s, t) => s + t.hours, 0)

  const download = () => {
    const blob = new Blob([progress.export()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `disha-progress-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setMessage('Backup downloaded.')
  }

  const restore = async (f: File) => {
    const parsed = parseProgress(await f.text())
    if (!parsed) {
      setMessage("That file isn't a Disha progress backup. Nothing changed.")
      return
    }
    progress.replace(parsed)
    setMessage(`Restored ${Object.keys(parsed.done).length} ticked items.`)
  }

  return (
    <div className="page">
      <PageHead
        kicker="Progress"
        title="How far you've come"
        lede="Everything you tick is saved in this browser only. Nothing is sent anywhere. Download a backup now and then, and restore it to move to another device."
      />

      <div className="stat-cards">
        <div className="card stat">
          <span className="stat-num">{Math.round((doneTasks / taskIds.length) * 100)}%</span>
          <span className="muted">of weekly tasks</span>
        </div>
        <div className="card stat">
          <span className="stat-num">{Math.round(doneHours)}</span>
          <span className="muted">of {Math.round(totalHours)} planned hours</span>
        </div>
        <div className="card stat">
          <span className="stat-num">{countDone(p, resources.map((r) => `r:${r.id}`))}</span>
          <span className="muted">resources finished</span>
        </div>
        <div className="card stat">
          <span className="stat-num">{countDone(p, questions.map((q) => `q:${q.id}`))}</span>
          <span className="muted">questions practised</span>
        </div>
      </div>
      {p.startedAt && <p className="muted">Started on {new Date(p.startedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>}

      <Section id="phases" title="By phase">
        <div className="meters">
          {phases.map((ph) => {
            const ids = weeksOfPhase(ph).flatMap((w) => w.tasks.map((t) => t.id))
            return <Meter key={ph.id} label={`${ph.n}. ${ph.title}`} value={countDone(p, ids)} max={ids.length} />
          })}
        </div>
      </Section>

      <div className="two-col">
        <Section id="modules" title="By module">
          <div className="meters">
            {modules.map((m) => (
              <Meter key={m.id} label={m.title} value={countDone(p, moduleCheckIds(m))} max={moduleCheckIds(m).length} compact />
            ))}
          </div>
        </Section>
        <Section id="projects" title="Projects">
          <div className="meters">
            {capstones.map((c) => {
              const ids = c.requirements.map((_, k) => `c:${c.id}:${k}`)
              return <Meter key={c.id} label={c.title} value={countDone(p, ids)} max={ids.length} compact />
            })}
          </div>
          <p>
            <Link to="/projects">Open projects</Link>
          </p>
        </Section>
      </div>

      <Section id="backup" title="Backup and restore">
        <div className="head-actions">
          <button type="button" className="btn" onClick={download}>
            Download backup
          </button>
          <button type="button" className="btn" onClick={() => file.current?.click()}>
            Restore from file
          </button>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void restore(f)
              e.target.value = ''
            }}
          />
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              if (window.confirm('Clear all progress in this browser? Download a backup first if you might want it back.')) {
                progress.reset()
                setMessage('Progress cleared.')
              }
            }}
          >
            Clear all progress
          </button>
        </div>
        <p role="status" className="muted">
          {message}
        </p>
      </Section>
    </div>
  )
}
