import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { capstones } from '../content/capstones.ts'
import { companies } from '../content/companies.ts'
import { counts, moduleTitles } from '../content/counts.ts'
import { docs } from '../content/docs.ts'
import { loops, questions } from '../content/interview.ts'
import { modules } from '../content/modules.ts'
import { phases, weeks } from '../content/roadmap.ts'
import { pay, roleSources } from '../content/role.ts'
import { resourceById, resources } from '../lib/content.ts'

const root = join(__dirname, '..', '..')
const moduleIds = new Set(modules.map((m) => m.id))
const capstoneIds = new Set(capstones.map((c) => c.id))
const docIds = new Set(docs.map((d) => d.id))
const staticRoutes = new Set(['/', '/role', '/roadmap', '/modules', '/projects', '/resources', '/interview', '/career', '/companies', '/docs', '/progress'])

function routeExists(to: string): boolean {
  const path = to.split(/[?#]/)[0]
  if (staticRoutes.has(path)) return true
  const [, section, id] = path.split('/')
  if (section === 'modules') return moduleIds.has(id as never)
  if (section === 'projects') return capstoneIds.has(id)
  if (section === 'docs') return docIds.has(id)
  return false
}

const dupes = (list: string[]) => list.filter((x, i) => list.indexOf(x) !== i)

describe('content integrity', () => {
  it('has unique ids everywhere', () => {
    expect(dupes(resources.map((r) => r.id))).toEqual([])
    expect(dupes(resources.map((r) => r.url))).toEqual([])
    expect(dupes(weeks.flatMap((w) => w.tasks.map((t) => t.id)))).toEqual([])
    expect(dupes(questions.map((q) => q.id))).toEqual([])
    expect(dupes(modules.flatMap((m) => m.exercises.map((x) => x.id)))).toEqual([])
    expect(dupes(capstones.map((c) => c.id))).toEqual([])
    expect(dupes(docs.map((d) => d.id))).toEqual([])
  })

  it('numbers weeks 1 to 24 and every phase covers its weeks', () => {
    expect(weeks.map((w) => w.n)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1))
    const covered = phases.flatMap((p) => Array.from({ length: p.weeks[1] - p.weeks[0] + 1 }, (_, i) => p.weeks[0] + i))
    expect(covered).toEqual(weeks.map((w) => w.n))
  })

  it('keeps every week near 12 hours with a coding practice task', () => {
    for (const w of weeks) {
      const hours = w.tasks.reduce((s, t) => s + t.hours, 0)
      expect(hours, `week ${w.n}`).toBeGreaterThanOrEqual(10)
      expect(hours, `week ${w.n}`).toBeLessThanOrEqual(14)
      expect(w.tasks.some((t) => t.resourceId === 'neetcode-roadmap' || t.resourceId === 'grind-75'), `week ${w.n}`).toBe(true)
    }
  })

  it('links only to things that exist', () => {
    for (const t of weeks.flatMap((w) => w.tasks)) {
      if (t.resourceId) expect(resourceById.has(t.resourceId), t.resourceId).toBe(true)
      if (t.to) expect(routeExists(t.to), t.to).toBe(true)
    }
    for (const m of modules) for (const id of m.resourceIds) expect(resourceById.has(id), `${m.id}: ${id}`).toBe(true)
    for (const w of weeks) for (const id of w.moduleIds) expect(moduleIds.has(id), id).toBe(true)
  })

  it('ships every doc file', () => {
    for (const d of docs) expect(existsSync(join(root, 'public', 'docs', d.file)), d.file).toBe(true)
  })

  it('uses https for every external link', () => {
    const urls = [
      ...resources.map((r) => r.url),
      ...companies.map((c) => c.url),
      ...loops.map((l) => l.sourceUrl),
      ...roleSources.map((s) => s.url),
      ...pay.map((p) => p.source.url),
    ]
    for (const url of urls) expect(url, url).toMatch(/^https:\/\/[^\s]+$/)
  })

  it('keeps the home page summary in step with the data', () => {
    expect(counts).toMatchObject({ modules: modules.length, capstones: capstones.length, questions: questions.length, docs: docs.length })
    expect(moduleTitles).toEqual(Object.fromEntries(modules.map((m) => [m.id, m.title])))
  })

  it('has no placeholder brackets or em dashes in visible text', () => {
    const text = JSON.stringify([modules, weeks, phases, capstones, questions, loops, companies, docs, resources])
    expect(text).not.toMatch(/\u2014/)
    expect(text).not.toMatch(/\[(Company|Name|Your|your|name|company|X)[^\]]*\](?!\()/)
    expect(text).not.toMatch(/<(name|company|your)[^>]*>/i)
    for (const d of docs) {
      const body = readFileSync(join(root, 'public', 'docs', d.file), 'utf8')
      expect(body, d.file).not.toMatch(/\u2014/)
      expect(body, d.file).not.toMatch(/\[(Company|Name|Your|your|name|company|X)[^\]]*\](?!\()/)
    }
  })

  it('gives every module, capstone and question enough substance', () => {
    for (const m of modules) {
      expect(m.goals.length, m.id).toBeGreaterThanOrEqual(4)
      expect(m.concepts.length, m.id).toBeGreaterThanOrEqual(8)
      expect(m.exercises.length, m.id).toBeGreaterThanOrEqual(3)
      expect(m.checkpoint.length, m.id).toBeGreaterThanOrEqual(4)
      expect(m.resourceIds.length, m.id).toBeGreaterThanOrEqual(5)
    }
    for (const c of capstones) expect(c.requirements.length, c.id).toBeGreaterThanOrEqual(6)
    for (const q of questions) expect(q.approach.length, q.id).toBeGreaterThanOrEqual(4)
  })
})
