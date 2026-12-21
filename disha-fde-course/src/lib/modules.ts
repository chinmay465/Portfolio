import { modules } from '../content/modules.ts'
import { weeks } from '../content/roadmap.ts'
import type { Module, ModuleId, Resource } from '../content/types.ts'
import { resourceById } from './content.ts'

export const moduleById = new Map<ModuleId, Module>(modules.map((m) => [m.id, m]))

export function resourcesForModule(module: Module): Resource[] {
  return module.resourceIds.map((id) => resourceById.get(id)).filter((r): r is Resource => Boolean(r))
}

export function weeksForModule(id: ModuleId): number[] {
  return weeks.filter((w) => w.moduleIds.includes(id)).map((w) => w.n)
}

/** Progress keys for a module page: its checkpoint lines and its exercises. */
export function moduleCheckIds(module: Module): string[] {
  return [...module.checkpoint.map((_, i) => `k:${module.id}:${i}`), ...module.exercises.map((x) => `x:${x.id}`)]
}
