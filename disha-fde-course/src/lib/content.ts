import { extraResources } from '../content/resources-extra.ts'
import { resources as baseResources } from '../content/resources.ts'
import { phases, weeks } from '../content/roadmap.ts'
import type { Phase, Resource, Task, Week } from '../content/types.ts'

export const resources: Resource[] = [...baseResources, ...extraResources]

export const byId = <T extends { id: string }>(list: T[]) => new Map(list.map((item) => [item.id, item]))

export const resourceById = byId(resources)

export const allTasks: (Task & { week: number })[] = weeks.flatMap((w) => w.tasks.map((t) => ({ ...t, week: w.n })))

export const totalHours = allTasks.reduce((sum, t) => sum + t.hours, 0)

export function phaseOfWeek(n: number): Phase {
  return phases.find((p) => n >= p.weeks[0] && n <= p.weeks[1]) ?? phases[0]
}

export function weeksOfPhase(phase: Phase): Week[] {
  return weeks.filter((w) => w.n >= phase.weeks[0] && w.n <= phase.weeks[1])
}

/** Weeks whose tasks point at a page (module, capstone or doc). */
export function weeksLinking(path: string): number[] {
  return weeks.filter((w) => w.tasks.some((t) => t.to === path)).map((w) => w.n)
}

export const pad = (n: number) => String(n).padStart(2, '0')

export const hoursLabel = (h: number) => `${Number.isInteger(h) ? h : h.toFixed(1)} h`

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
