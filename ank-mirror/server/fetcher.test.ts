import { describe, expect, it } from 'vitest'
import { openDb } from './db.ts'
import { runOnce, todayInIndia } from './fetcher.ts'
import { PoliteClient } from './polite.ts'
import { MirrorStore } from './store.ts'

describe('runOnce', () => {
  it('records a refusal instead of retrying, and prunes old editions', async () => {
    const db = await openDb(undefined, 'memory://')
    const store = new MirrorStore(db)
    await store.migrate()
    await store.saveEdition({ paper: 'sakal', city: 'pune', date: '2026-11-01', pages: 0, status: 'empty', note: null }, [])
    const fetchImpl = (async () => new Response('', { status: 403 })) as unknown as typeof fetch
    const result = await runOnce(store, {
      date: '2026-12-10', cities: ['pune', 'mumbai'], keepDays: 7,
      client: new PoliteClient({ fetchImpl, sleep: async () => {} }), log: () => {},
    })
    expect(result.saved).toEqual([])
    expect(result.requests).toBe(1) // robots.txt only: 403 there means stay away
    const rows = await store.list()
    expect(rows.map((r) => [r.city, r.status])).toEqual([['mumbai', 'refused'], ['pune', 'refused']])
    await db.close()
  })

  it('uses India time for today', () => {
    expect(todayInIndia(new Date('2026-12-10T20:00:00Z'))).toBe('2026-12-11')
  })
})
