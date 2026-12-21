import { capstones } from '../content/capstones.ts'
import { companies } from '../content/companies.ts'
import { docs } from '../content/docs.ts'
import { questions } from '../content/interview.ts'
import { modules } from '../content/modules.ts'
import { weeks } from '../content/roadmap.ts'
import { pad, resources } from './content.ts'
import { moduleById } from './modules.ts'

export interface Hit {
  kind: 'Module' | 'Week' | 'Project' | 'Resource' | 'Question' | 'Doc' | 'Company'
  title: string
  detail: string
  /** Internal path, or an external URL for resources. */
  href: string
  external?: boolean
  haystack: string
}

const index: Hit[] = [
  ...modules.map((m) => ({ kind: 'Module' as const, title: m.title, detail: m.summary, href: `/modules/${m.id}`, haystack: `${m.title} ${m.summary} ${m.concepts.map((c) => c.title).join(' ')}` })),
  ...weeks.map((w) => ({ kind: 'Week' as const, title: `Week ${pad(w.n)}: ${w.title}`, detail: w.focus, href: `/roadmap#week-${w.n}`, haystack: `week ${w.n} ${w.title} ${w.focus} ${w.tasks.map((t) => t.label).join(' ')}` })),
  ...capstones.map((c) => ({ kind: 'Project' as const, title: c.title, detail: c.signal, href: `/projects/${c.id}`, haystack: `${c.title} ${c.stack.join(' ')} ${c.customerBrief}` })),
  ...resources.map((r) => ({ kind: 'Resource' as const, title: r.title, detail: `${r.provider} · ${moduleById.get(r.module)?.title ?? ''}`, href: r.url, external: true, haystack: `${r.title} ${r.provider} ${r.why} ${r.module}` })),
  ...questions.map((q) => ({ kind: 'Question' as const, title: q.prompt, detail: q.kind, href: `/interview?q=${q.id}#${q.id}`, haystack: `${q.prompt} ${q.kind}` })),
  ...docs.map((d) => ({ kind: 'Doc' as const, title: d.title, detail: d.summary, href: `/docs/${d.id}`, haystack: `${d.title} ${d.summary}` })),
  ...companies.map((c) => ({ kind: 'Company' as const, title: c.name, detail: `${c.role} · ${c.location}`, href: '/companies', haystack: `${c.name} ${c.role} ${c.location} ${c.stack.join(' ')}` })),
]

/** Every word of the query must appear; title matches rank first. */
export function searchIndex(query: string, items: Hit[] = index, limit = 30): Hit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const scored: { hit: Hit; score: number }[] = []
  for (const hit of items) {
    const hay = hit.haystack.toLowerCase()
    const title = hit.title.toLowerCase()
    if (!words.every((w) => hay.includes(w) || title.includes(w))) continue
    let score = 0
    for (const w of words) {
      if (title.startsWith(w)) score += 6
      else if (title.includes(w)) score += 3
      else score += 1
    }
    if (hit.kind === 'Module' || hit.kind === 'Project') score += 1
    scored.push({ hit, score })
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((s) => s.hit)
}
