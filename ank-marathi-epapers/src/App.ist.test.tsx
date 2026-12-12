import { renderToString } from 'react-dom/server'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

// Publishers date issues in IST. These tests pin the device to a US and an Australian
// time zone and the clock to either side of IST midnight, then check the header, the
// picker's max, the Sakal Pune link and the read marks all follow the IST date.

let store: Record<string, string>

beforeEach(() => {
  store = { 'ank:lang': JSON.stringify('en') }
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => {
      store[k] = v
    },
    removeItem: (k: string) => {
      delete store[k]
    },
  })
  vi.useFakeTimers({ toFake: ['Date'] })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

// stubEnv sets process.env.TZ, which Node applies to Date straight away.
afterAll(() => vi.unstubAllEnvs())

const sakalPune = (day: string) => `https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Pune/Main/${day}`

const renderAt = (iso: string) => {
  vi.setSystemTime(new Date(iso))
  return renderToString(<App />)
}

const cases: { tz: string; at: string; local: string; ist: string; header: string }[] = [
  // 03:00 on 10 Dec in Sydney is 21:30 on 9 Dec in India: the 10 Dec issue isn't out.
  { tz: 'Australia/Sydney', at: '2026-12-09T16:00:00Z', local: '2026-12-10', ist: '2026-12-09', header: '9 December 2026' },
  { tz: 'Australia/Sydney', at: '2026-12-09T18:29:59Z', local: '2026-12-10', ist: '2026-12-09', header: '9 December 2026' },
  { tz: 'Australia/Sydney', at: '2026-12-09T18:30:00Z', local: '2026-12-10', ist: '2026-12-10', header: '10 December 2026' },
  // 20:00 on 9 Dec in New York is 06:30 on 10 Dec in India: today's issue is the 10th.
  { tz: 'America/New_York', at: '2026-12-10T01:00:00Z', local: '2026-12-09', ist: '2026-12-10', header: '10 December 2026' },
  { tz: 'America/New_York', at: '2026-12-09T18:29:59Z', local: '2026-12-09', ist: '2026-12-09', header: '9 December 2026' },
  { tz: 'America/New_York', at: '2026-12-09T18:30:00Z', local: '2026-12-09', ist: '2026-12-10', header: '10 December 2026' },
]

describe.each(['Australia/Sydney', 'America/New_York'])('device in %s', (tz) => {
  beforeAll(() => {
    vi.stubEnv('TZ', tz)
  })

  it.each(cases.filter((c) => c.tz === tz))('at $at opens the $ist issue', ({ at, local, ist, header }) => {
    // The device's own calendar date really is `local`, so the test exercises the bug.
    const d = new Date(at)
    const deviceDay = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    expect(deviceDay).toBe(local)

    const html = renderAt(at)
    expect(html).toContain(`href="${sakalPune(ist)}"`)
    expect(html).toContain(`max="${ist}"`)
    expect(html).toContain(`value="${ist}"`)
    expect(html).toContain(header)
    expect(html).toContain('India time (IST)')
  })

  it('resets read marks at IST midnight, not local midnight', () => {
    store['ank:read'] = JSON.stringify({ day: '2026-12-09', ids: ['sakal'] })
    // 23:59 IST on 9 Dec: still the same reading day.
    expect(renderAt('2026-12-09T18:29:00Z')).toContain('1 of 7 read')
    // 00:00 IST on 10 Dec: a new day.
    expect(renderAt('2026-12-09T18:30:00Z')).toContain('0 of 7 read')
  })
})
