import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Resource } from '../content/types.ts'
import { hostOf } from '../lib/content.ts'
import { progress, useProgress } from '../lib/progress.ts'

export function PageHead({ kicker, title, lede, children }: { kicker?: string; title: string; lede?: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-head">
      {kicker && <p className="kicker">{kicker}</p>}
      <h1>{title}</h1>
      {lede && <p className="lede">{lede}</p>}
      {children}
    </header>
  )
}

/** A checkbox whose state is saved in this browser. */
export function Check({ id, label, children, className }: { id: string; label: string; children?: ReactNode; className?: string }) {
  const p = useProgress()
  const done = Boolean(p.done[id])
  return (
    <label className={`check ${done ? 'is-done' : ''} ${className ?? ''}`}>
      <input type="checkbox" checked={done} onChange={() => progress.toggle(id)} aria-label={children ? label : undefined} />
      <span className="check-box" aria-hidden="true" />
      <span className="check-body">{children ?? label}</span>
    </label>
  )
}

export function Meter({ value, max, label, compact }: { value: number; max: number; label: string; compact?: boolean }) {
  const pct = max === 0 ? 0 : Math.round((value / max) * 100)
  return (
    <div className={`meter ${compact ? 'meter-compact' : ''}`}>
      <div className="meter-top">
        <span>{label}</span>
        <span className="meter-num">
          {value}/{max} <span className="muted">({pct}%)</span>
        </span>
      </div>
      <div className="meter-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
        <div className="meter-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

const typeLabel: Record<Resource['type'], string> = {
  docs: 'Docs',
  course: 'Course',
  video: 'Video',
  article: 'Article',
  book: 'Book',
  tool: 'Tool',
  practice: 'Practice',
}

export function ResourceItem({ resource, showModule }: { resource: Resource; showModule?: string }) {
  const id = `r:${resource.id}`
  const p = useProgress()
  const done = Boolean(p.done[id])
  return (
    <li className={`resource ${done ? 'is-done' : ''}`}>
      <label className="resource-check">
        <input type="checkbox" checked={done} onChange={() => progress.toggle(id)} aria-label={`Mark "${resource.title}" as read`} />
        <span className="check-box" aria-hidden="true" />
      </label>
      <div className="resource-body">
        <a href={resource.url} target="_blank" rel="noopener noreferrer" className="resource-title">
          {resource.title}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        <p className="resource-why">{resource.why}</p>
        <p className="resource-meta">
          <span className={`tag tag-${resource.type}`}>{typeLabel[resource.type]}</span>
          <span>{resource.provider}</span>
          <span className="muted">{hostOf(resource.url)}</span>
          {showModule && <span className="muted">{showModule}</span>}
          {resource.note && <span className="note">{resource.note}</span>}
        </p>
      </div>
    </li>
  )
}

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      className="btn btn-small"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setCopied(true)
          setTimeout(() => setCopied(false), 1600)
        } catch {
          setCopied(false)
        }
      }}
    >
      <span aria-live="polite">{copied ? 'Copied' : label}</span>
    </button>
  )
}

export function List({ items, className }: { items: ReactNode[]; className?: string }) {
  return (
    <ul className={className ?? 'list'}>
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  )
}

export function TaskLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to}>{children}</Link>
}

export function Section({ id, title, children, aside }: { id?: string; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="section" id={id} aria-labelledby={id ? `${id}-h` : undefined}>
      <div className="section-head">
        <h2 id={id ? `${id}-h` : undefined}>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}
