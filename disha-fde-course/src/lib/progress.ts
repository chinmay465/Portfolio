import { useSyncExternalStore } from 'react'

/**
 * Progress lives in this browser only (localStorage). Keys are task ids (w03-t2),
 * resource ids (r:<id>), capstone requirement ids (c:<capstone>:<index>), exercise ids
 * (x:<id>) and checkpoint ids (k:<module>:<index>).
 */
export interface ProgressState {
  version: 1
  done: Record<string, number>
  startedAt?: string
}

export const STORAGE_KEY = 'disha:progress:v1'

const empty = (): ProgressState => ({ version: 1, done: {} })

function read(): ProgressState {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY)
    if (!raw) return empty()
    return parseProgress(raw) ?? empty()
  } catch {
    return empty()
  }
}

/** Validates an imported or stored JSON string. Returns null when it isn't Disha progress. */
export function parseProgress(raw: string): ProgressState | null {
  try {
    const data = JSON.parse(raw) as Partial<ProgressState>
    if (!data || data.version !== 1 || typeof data.done !== 'object' || data.done === null) return null
    const done: Record<string, number> = {}
    for (const [key, value] of Object.entries(data.done)) {
      if (typeof key === 'string' && key.length < 200 && typeof value === 'number' && Number.isFinite(value)) done[key] = value
    }
    return { version: 1, done, startedAt: typeof data.startedAt === 'string' ? data.startedAt : undefined }
  } catch {
    return null
  }
}

let state: ProgressState = read()
const listeners = new Set<() => void>()

function commit(next: ProgressState) {
  state = next
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage full or blocked (private mode): progress still works for this visit.
  }
  listeners.forEach((l) => l())
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
      state = read()
      listeners.forEach((l) => l())
    }
  })
}

export const progress = {
  get: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  isDone: (id: string) => Boolean(state.done[id]),
  toggle(id: string) {
    const done = { ...state.done }
    if (done[id]) delete done[id]
    else done[id] = Date.now()
    commit({ ...state, done, startedAt: state.startedAt ?? new Date().toISOString() })
  },
  setMany(ids: string[], value: boolean) {
    const done = { ...state.done }
    for (const id of ids) {
      if (value) done[id] = done[id] ?? Date.now()
      else delete done[id]
    }
    commit({ ...state, done, startedAt: state.startedAt ?? new Date().toISOString() })
  },
  replace(next: ProgressState) {
    commit(next)
  },
  reset() {
    commit(empty())
  },
  export: () => JSON.stringify(state, null, 2),
}

export function useProgress(): ProgressState {
  return useSyncExternalStore(progress.subscribe, progress.get, progress.get)
}

export function countDone(p: ProgressState, ids: string[]): number {
  return ids.reduce((n, id) => n + (p.done[id] ? 1 : 0), 0)
}
