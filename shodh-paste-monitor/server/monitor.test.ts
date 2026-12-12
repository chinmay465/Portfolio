import { afterEach, describe, expect, it } from 'vitest'
import { Monitor } from './monitor.ts'
import type { MatchRecord, Paste, Provider } from './monitor.ts'

const settle = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** A source whose answers are released by hand, to stop or restart mid-poll. */
function slowSource() {
  const waiting: Array<(p: Paste[]) => void> = []
  let polls = 0
  const provider: Provider = {
    name: 'slow',
    fetchRecent: () => {
      polls++
      return new Promise((resolve) => waiting.push(resolve))
    },
  }
  return {
    provider,
    get polls() {
      return polls
    },
    release(pastes: Paste[]) {
      for (const resolve of waiting.splice(0)) resolve(pastes)
    },
  }
}

let monitor: Monitor
afterEach(() => monitor?.stop())

function configure(m: Monitor, provider: Provider, keywords: string[]) {
  m.configure({ providers: [provider], keywords, mode: 'any', intervalMs: 20, matchOptions: {} })
}

describe('Monitor', () => {
  it('drops a poll that was in flight when it was stopped', async () => {
    const src = slowSource()
    monitor = new Monitor()
    const matches: MatchRecord[] = []
    monitor.on('match', (m: MatchRecord) => matches.push(m))
    configure(monitor, src.provider, ['acme'])

    monitor.start()
    monitor.stop()
    src.release([{ id: 'late', content: 'acme' }])
    await settle(60)

    expect(matches).toEqual([])
    expect(monitor.stats.scanned).toBe(0)
    expect(src.polls).toBe(1) // nothing was rescheduled
  })

  it('restarting mid-poll leaves one poll loop, on the new settings', async () => {
    const src = slowSource()
    monitor = new Monitor()
    const matches: MatchRecord[] = []
    monitor.on('match', (m: MatchRecord) => matches.push(m))

    configure(monitor, src.provider, ['old'])
    monitor.start()
    configure(monitor, src.provider, ['new'])
    monitor.start() // two polls now wait on the source
    expect(src.polls).toBe(2)

    src.release([{ id: 'p1', content: 'old and new' }])
    await settle(5)
    // Only the current run counts the paste, and only once.
    expect(matches.map((m) => m.matchedKeywords)).toEqual([['new']])
    expect(monitor.stats.scanned).toBe(1)

    await settle(60) // one interval later: exactly one follow-up poll, not two
    expect(src.polls).toBe(3)
  })
})
