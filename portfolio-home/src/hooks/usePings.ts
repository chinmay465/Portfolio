import { useEffect, useState } from 'react'
import { ping, type PingState } from '../lib/ping'
import type { Project, ProjectId } from '../data/projects'

export interface Health {
  state: PingState
  ms?: number
  history: number[]
}

const REPEAT_MS = 30_000
const KEEP = 10

/** Pings every live web app on load and every 30 s while the tab is open. */
export function usePings(list: (Project & { live: string })[]): Partial<Record<ProjectId, Health>> {
  const [health, setHealth] = useState(() =>
    Object.fromEntries(list.map((p) => [p.id, { state: 'checking', history: [] } as Health])) as Partial<
      Record<ProjectId, Health>
    >,
  )

  useEffect(() => {
    const ctrl = new AbortController()
    const update = (id: ProjectId, fn: (h: Health) => Health) =>
      setHealth((prev) => ({ ...prev, [id]: fn(prev[id] ?? { state: 'checking', history: [] }) }))

    // A ping can outlast the repeat interval, so answers can arrive out of order.
    // Pings are numbered, and one older than the answer already shown is dropped.
    let sent = 0
    const answered = new Map<ProjectId, number>()

    const check = (p: Project & { live: string }) => {
      const n = ++sent
      const current = () => !ctrl.signal.aborted && n > (answered.get(p.id) ?? 0)
      const onSlow = () => {
        if (current()) update(p.id, (h) => (h.state === 'online' ? h : { ...h, state: 'waking' }))
      }
      ping(p.live, onSlow, ctrl.signal).then((r) => {
        if (!current()) return
        answered.set(p.id, n)
        update(p.id, (h) => ({
          state: r.state,
          ms: r.ms,
          history: r.state === 'online' ? [...h.history, r.ms].slice(-KEEP) : h.history,
        }))
      })
    }

    list.forEach(check)
    const timer = setInterval(() => {
      if (!document.hidden) list.forEach(check)
    }, REPEAT_MS)
    return () => {
      ctrl.abort()
      clearInterval(timer)
    }
  }, [list])

  return health
}

export function healthLabel(h: Health): string {
  switch (h.state) {
    case 'checking':
      return 'Checking'
    case 'waking':
      return 'Waking the server'
    case 'online':
      return `Live, ${h.ms} ms`
    case 'unreachable':
      return 'No answer yet'
    case 'blocked':
      return "Can't check from here"
  }
}
