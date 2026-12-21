import { capstones } from '../content/capstones.ts'
import type { Capstone } from '../content/types.ts'
import { allTasks, byId } from './content.ts'

export const capstoneById = byId(capstones)

/** Hours the roadmap sets aside for a capstone (tasks that link to its page). */
export function planHours(capstone: Capstone): number {
  return allTasks.filter((t) => t.to === `/projects/${capstone.id}`).reduce((sum, t) => sum + t.hours, 0)
}

export const requirementIds = (c: Capstone) => c.requirements.map((_, k) => `c:${c.id}:${k}`)
