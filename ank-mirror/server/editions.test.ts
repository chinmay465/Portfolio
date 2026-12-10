import { describe, expect, it } from 'vitest'
import { Editions, recentDates, todayInIndia } from './editions.ts'
import { SiteRefused } from './polite.ts'

const pages = (count: number) => Array.from({ length: count }, (_, i) => ({ n: i + 1, mime: 'image/jpeg', bytes: Buffer.from([i + 1]) }))

describe('Editions', () => {
  it('fetches an edition once, even when opened twice at once', async () => {
    let loads = 0
    const ed = new Editions({ load: async () => { loads++; return pages(3) } })
    const [a, b] = await Promise.all([ed.open('sakal', 'pune', 'Main', '2026-12-10'), ed.open('sakal', 'pune', 'Main', '2026-12-10')])
    expect(a).toEqual({ status: 'ok', pages: 3 })
    expect(b).toEqual(a)
    expect(loads).toBe(1)
    expect(ed.page('sakal', 'pune', 'Main', '2026-12-10', 2)?.bytes[0]).toBe(2)
  })

  it('drops an edition after it sits idle, and holds only a few at once', async () => {
    let t = 0
    const ed = new Editions({ load: async () => pages(1), idleMs: 1000, maxHeld: 2, now: () => t })
    await ed.open('sakal', 'pune', 'Main', '2026-12-10')
    t = 1; await ed.open('sakal', 'mumbai', 'Main', '2026-12-10')
    t = 2; await ed.open('sakal', 'nashik', 'Main', '2026-12-10')
    expect(ed.size).toBe(2)
    expect(ed.page('sakal', 'pune', 'Main', '2026-12-10', 1)).toBeNull()
    t = 5000
    expect(ed.page('sakal', 'nashik', 'Main', '2026-12-10', 1)).toBeNull()
    expect(ed.size).toBe(0)
  })

  it('reports a refusal and keeps nothing', async () => {
    const ed = new Editions({ load: async () => { throw new SiteRefused('epaper.esakal.com', 'answered 403') } })
    expect(await ed.open('sakal', 'pune', 'Main', '2026-12-10')).toMatchObject({ status: 'refused' })
    expect(ed.size).toBe(0)
  })

  it('works in India’s date', () => {
    expect(todayInIndia(new Date('2026-12-10T20:00:00Z'))).toBe('2026-12-11')
    expect(recentDates(3, new Date('2026-12-01T00:00:00Z'))).toEqual(['2026-12-01', '2026-11-30', '2026-11-29'])
  })
})
