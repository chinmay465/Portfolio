import { describe, expect, it } from 'vitest'
import { Editions, recentDates, todayInIndia } from './editions.ts'
import type { EditionsOptions } from './editions.ts'
import { SiteRefused } from './polite.ts'
import type { FetchedPage } from './sources/sakal.ts'

const page = (n: number): FetchedPage => ({ n, mime: 'image/jpeg', bytes: Buffer.from([n]) })
/** A load that hands over `count` pages straight away. */
const instant = (count: number): EditionsOptions['load'] => async (_p, _c, _e, _d, onPage) => {
  for (let n = 1; n <= count; n++) onPage(page(n))
}
/** A load whose pages arrive only when the test says so. */
function controlled() {
  let send!: (n: number) => void
  let end!: () => void
  const load: EditionsOptions['load'] = (_p, _c, _e, _d, onPage) => new Promise<void>((resolve) => {
    send = (n) => onPage(page(n))
    end = resolve
  })
  return { load, send: (n: number) => send(n), end: () => end() }
}
const tick = () => new Promise((r) => setTimeout(r, 0))

describe('Editions', () => {
  it('fetches an edition once, even when opened twice at once', async () => {
    let loads = 0
    const ed = new Editions({ load: async (...args) => { loads++; await instant(3)(...args) } })
    const [a, b] = await Promise.all([ed.open('sakal', 'pune', 'Main', '2026-12-10'), ed.open('sakal', 'pune', 'Main', '2026-12-10')])
    expect(a).toMatchObject({ status: 'ok' })
    expect(b).toMatchObject({ status: 'ok' })
    expect(loads).toBe(1)
    expect((await ed.page('sakal', 'pune', 'Main', '2026-12-10', 2))?.bytes[0]).toBe(2)
    expect(ed.status('sakal', 'pune', 'Main', '2026-12-10')).toEqual({ pages: 3, done: true })
  })

  it('opens as soon as page 1 is in and keeps downloading the rest', async () => {
    const site = controlled()
    const ed = new Editions({ load: site.load })
    const opening = ed.open('sakal', 'pune', 'Main', '2026-12-10')
    await tick()
    site.send(1)
    expect(await opening).toEqual({ status: 'ok', pages: 1, done: false })
    expect((await ed.page('sakal', 'pune', 'Main', '2026-12-10', 1))?.bytes[0]).toBe(1)

    // Page 2 is asked for before it's downloaded: it's sent the moment it arrives, without waiting for page 3.
    let got: FetchedPage | null | undefined
    const asking = ed.page('sakal', 'pune', 'Main', '2026-12-10', 2).then((p) => { got = p })
    await tick()
    expect(got).toBeUndefined()
    site.send(2)
    await asking
    expect(got?.bytes[0]).toBe(2)
    expect(ed.status('sakal', 'pune', 'Main', '2026-12-10')).toEqual({ pages: 2, done: false })

    site.send(3)
    site.end()
    await tick()
    expect(ed.status('sakal', 'pune', 'Main', '2026-12-10')).toEqual({ pages: 3, done: true })
  })

  it('answers a waiting page request with nothing once the edition turns out shorter', async () => {
    const site = controlled()
    const ed = new Editions({ load: site.load })
    const opening = ed.open('sakal', 'pune', 'Main', '2026-12-10')
    await tick()
    site.send(1)
    await opening
    const asking = ed.page('sakal', 'pune', 'Main', '2026-12-10', 3)
    site.end()
    expect(await asking).toBeNull()
  })

  it('drops an edition after it sits idle, and holds only a few at once', async () => {
    let t = 0
    const ed = new Editions({ load: instant(1), idleMs: 1000, maxHeld: 2, now: () => t })
    await ed.open('sakal', 'pune', 'Main', '2026-12-10')
    t = 1; await ed.open('sakal', 'mumbai', 'Main', '2026-12-10')
    t = 2; await ed.open('sakal', 'nashik', 'Main', '2026-12-10')
    expect(ed.size).toBe(2)
    expect(await ed.page('sakal', 'pune', 'Main', '2026-12-10', 1)).toBeNull()
    t = 5000
    expect(await ed.page('sakal', 'nashik', 'Main', '2026-12-10', 1)).toBeNull()
    expect(ed.size).toBe(0)
  })

  it('reports an edition that isn’t published and keeps nothing', async () => {
    const ed = new Editions({ load: instant(0) })
    expect(await ed.open('sakal', 'pune', 'Saptarang', '2026-12-10')).toMatchObject({ status: 'empty' })
    expect(ed.size).toBe(0)
  })

  it('reports a refusal and keeps nothing', async () => {
    const ed = new Editions({ load: async () => { throw new SiteRefused('epaper.esakal.com', 'answered 403') } })
    expect(await ed.open('sakal', 'pune', 'Main', '2026-12-10')).toMatchObject({ status: 'refused' })
    expect(ed.size).toBe(0)
  })

  it('keeps the pages it got when the site stops partway', async () => {
    const ed = new Editions({ load: async (...args) => { await instant(2)(...args); throw new SiteRefused('epaper.esakal.com', 'answered 429') } })
    expect(await ed.open('sakal', 'pune', 'Main', '2026-12-10')).toMatchObject({ status: 'ok' })
    await tick()
    expect(ed.status('sakal', 'pune', 'Main', '2026-12-10')).toEqual({ pages: 2, done: true })
  })

  it('works in India’s date', () => {
    expect(todayInIndia(new Date('2026-12-10T20:00:00Z'))).toBe('2026-12-11')
    expect(recentDates(3, new Date('2026-12-01T00:00:00Z'))).toEqual(['2026-12-01', '2026-11-30', '2026-11-29'])
  })
})
