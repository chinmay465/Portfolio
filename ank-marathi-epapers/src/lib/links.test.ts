import { describe, expect, it } from 'vitest'
import { PAPERS } from '../data/papers'
import { dayKey } from './format'
import { chooseIssue, isAvailableIn, parseIssueDate, resolveLink, storedIssueValue, toIssueDate } from './links'

const paper = (id: string) => PAPERS.find((p) => p.id === id)!
const date = { y: 2026, m: 11, d: 7 }

describe('resolveLink', () => {
  it('builds Sakal city + date links', () => {
    expect(resolveLink(paper('sakal'), 'pune', date)).toEqual({
      href: 'https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Pune/Main/2026-11-07',
      kind: 'dated',
    })
    expect(resolveLink(paper('sakal'), 'ahilyanagar', date).href).toContain('q=Nagar/Main/')
  })

  it('builds Lokmat links with the encoded edition name', () => {
    expect(resolveLink(paper('lokmat'), 'pune', date).href).toBe(
      'https://epaper.lokmat.com/main-editions/Pune%20Main/2026-11-07/1',
    )
  })

  it('builds Pudhari links from name and code', () => {
    expect(resolveLink(paper('pudhari'), 'thane', date).href).toBe(
      'https://epaper.pudhari.news/edition/Thane/PUDHARI_THE/PUDHARI_THE_20261107/page/1',
    )
  })

  it('marks Tarun Bharat links as latest-issue only', () => {
    expect(resolveLink(paper('tarun-bharat'), 'kolhapur', date)).toEqual({
      href: 'https://epaper.tarunbharat.com/t/31522',
      kind: 'latest',
    })
  })

  it('opens Loksatta cities on their fixed latest-issue pages', () => {
    expect(resolveLink(paper('loksatta'), 'pune', date)).toEqual({
      href: 'https://epaper.loksatta.com/t/643/latest/Pune',
      kind: 'latest',
    })
    expect(resolveLink(paper('loksatta'), 'sambhajinagar', date).href).toBe(
      'https://epaper.loksatta.com/t/28138/latest/Chhatrapati-Sambhajinagar',
    )
  })

  it('opens Maharashtra Times city pages', () => {
    expect(resolveLink(paper('maharashtra-times'), 'pune', date)).toEqual({
      href: 'https://epaper.indiatimes.com/timesepaper/publication-maharashtra-times,city-pune.cms',
      kind: 'latest',
    })
  })

  it('falls back to the home page without a city or a known edition', () => {
    expect(resolveLink(paper('sakal'), null, date)).toEqual({ href: 'https://epaper.esakal.com/', kind: 'home' })
    expect(resolveLink(paper('pudhari'), 'satara', date).kind).toBe('home')
    expect(resolveLink(paper('maharashtra-times'), 'nagpur', date).kind).toBe('home')
  })

  it('only lists editions for cities the paper publishes in', () => {
    for (const p of PAPERS) {
      for (const city of Object.keys(p.editions ?? {})) {
        expect(p.cities, `${p.id} → ${city}`).toContain(city)
      }
    }
  })
})

describe('isAvailableIn', () => {
  it('checks the paper publishes in the city', () => {
    expect(isAvailableIn(paper('tarun-bharat'), 'pune')).toBe(false)
    expect(isAvailableIn(paper('tarun-bharat'), 'kolhapur')).toBe(true)
    expect(isAvailableIn(paper('tarun-bharat'), null)).toBe(true)
  })

  it('sends unavailable papers to their home page', () => {
    expect(resolveLink(paper('tarun-bharat'), 'pune', date)).toEqual({
      href: 'https://epaper.tarunbharat.com/',
      kind: 'home',
    })
  })
})

describe('parseIssueDate', () => {
  it('accepts valid dates and rejects the rest', () => {
    expect(parseIssueDate('2026-11-17')).toEqual({ y: 2026, m: 11, d: 17 })
    expect(parseIssueDate('2026-02-30')).toBeNull()
    expect(parseIssueDate('2028-02-29')).toEqual({ y: 2028, m: 2, d: 29 })
    expect(parseIssueDate('2026-13-01')).toBeNull()
    expect(parseIssueDate('2026-11-7')).toBeNull()
    expect(parseIssueDate('')).toBeNull()
  })
})

describe('issue date across IST midnight', () => {
  // 23:59 IST on 21 Dec 2026, and 00:01 IST on 22 Dec, as instants.
  const lateOn21 = new Date('2026-12-21T18:29:00Z')
  const justAfterMidnight = new Date('2026-12-21T18:31:00Z')

  it('keeps today as today after picking it, once the day rolls over', () => {
    const stored = storedIssueValue('2026-12-21', dayKey(lateOn21))
    expect(stored).toBe('')
    expect(chooseIssue(stored, dayKey(lateOn21), toIssueDate(lateOn21))).toEqual({
      issueDate: { y: 2026, m: 12, d: 21 },
      isToday: true,
    })
    expect(chooseIssue(stored, dayKey(justAfterMidnight), toIssueDate(justAfterMidnight))).toEqual({
      issueDate: { y: 2026, m: 12, d: 22 },
      isToday: true,
    })
  })

  it('keeps a day picked before today on that day after midnight', () => {
    const stored = storedIssueValue('2026-12-20', dayKey(lateOn21))
    expect(stored).toBe('2026-12-20')
    expect(chooseIssue(stored, dayKey(justAfterMidnight), toIssueDate(justAfterMidnight))).toEqual({
      issueDate: { y: 2026, m: 12, d: 20 },
      isToday: false,
    })
  })

  it('stores nothing for a future or invalid pick, so it shows today', () => {
    expect(storedIssueValue('2026-12-22', dayKey(lateOn21))).toBe('')
    expect(storedIssueValue('2026-02-30', dayKey(lateOn21))).toBe('')
    expect(storedIssueValue('', dayKey(lateOn21))).toBe('')
    expect(chooseIssue('2026-12-22', dayKey(lateOn21), toIssueDate(lateOn21)).isToday).toBe(true)
  })
})
