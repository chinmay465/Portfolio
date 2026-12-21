import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { modules } from '../content/modules.ts'
import type { ResourceType } from '../content/types.ts'
import { PageHead, ResourceItem } from '../components/ui.tsx'
import { usePageMeta } from '../lib/meta.ts'
import { resources } from '../lib/content.ts'
import { moduleById } from '../lib/modules.ts'
import { countDone, useProgress } from '../lib/progress.ts'

const types: { id: ResourceType; label: string }[] = [
  { id: 'docs', label: 'Docs' },
  { id: 'course', label: 'Courses' },
  { id: 'video', label: 'Videos' },
  { id: 'article', label: 'Articles' },
  { id: 'book', label: 'Books' },
  { id: 'practice', label: 'Practice' },
  { id: 'tool', label: 'Tools' },
]

export default function Resources() {
  usePageMeta('Free resources', 'Every free resource in the Disha FDE course, filterable by module and type.')
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const mod = params.get('module') ?? ''
  const type = params.get('type') ?? ''
  const hideDone = params.get('hide') === 'done'
  const p = useProgress()

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const filtered = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return resources.filter((r) => {
      if (mod && r.module !== mod) return false
      if (type && r.type !== type) return false
      if (hideDone && p.done[`r:${r.id}`]) return false
      const hay = `${r.title} ${r.provider} ${r.why}`.toLowerCase()
      return words.every((w) => hay.includes(w))
    })
  }, [q, mod, type, hideDone, p])

  const grouped = modules
    .map((m) => ({ module: m, items: filtered.filter((r) => r.module === m.id) }))
    .filter((g) => g.items.length > 0)

  const readCount = countDone(
    p,
    resources.map((r) => `r:${r.id}`),
  )

  return (
    <div className="page">
      <PageHead
        kicker="Library"
        title="Free resources"
        lede={`${resources.length} links, all free to read or watch: official docs, open courses, free books by their authors and talks. Each was opened and checked on 21 December 2026. You've marked ${readCount} as done.`}
      />
      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="field">
          <span>Search</span>
          <input type="search" value={q} onChange={(e) => set('q', e.target.value)} placeholder="e.g. webhooks, pgvector, evals" />
        </label>
        <label className="field">
          <span>Module</span>
          <select value={mod} onChange={(e) => set('module', e.target.value)}>
            <option value="">All modules</option>
            {modules.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Type</span>
          <select value={type} onChange={(e) => set('type', e.target.value)}>
            <option value="">All types</option>
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="toggle">
          <input type="checkbox" checked={hideDone} onChange={(e) => set('hide', e.target.checked ? 'done' : '')} />
          <span>Hide done</span>
        </label>
      </form>
      <p className="muted" aria-live="polite">
        Showing {filtered.length} of {resources.length}
      </p>
      {grouped.map((g) => (
        <section key={g.module.id} className="section" aria-labelledby={`res-${g.module.id}`}>
          <h2 id={`res-${g.module.id}`}>
            {moduleById.get(g.module.id)?.title} <span className="muted small">({g.items.length})</span>
          </h2>
          <ul className="resources resources-grid">
            {g.items.map((r) => (
              <ResourceItem key={r.id} resource={r} />
            ))}
          </ul>
        </section>
      ))}
      {grouped.length === 0 && <p>No resources match. Clear a filter to see more.</p>}
    </div>
  )
}
