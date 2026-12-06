import type { Paste, Provider } from '../monitor.ts'

/**
 * A paste source for tests. Each poll takes the next queued batch; once the
 * queue is empty it returns nothing, like a quiet site. `push` adds batches
 * while the monitor runs.
 */
export interface FakeSource {
  provider: Provider
  push(...batches: Paste[][]): void
  /** How many times the poller has asked for pastes. */
  readonly polls: number
}

export function createFakeSource(batches: Paste[][] = [], name = 'fake'): FakeSource {
  const queue = [...batches]
  let polls = 0
  return {
    provider: {
      name,
      async fetchRecent(): Promise<Paste[]> {
        polls++
        return queue.shift() ?? []
      },
    },
    push(...more) {
      queue.push(...more)
    },
    get polls() {
      return polls
    },
  }
}
