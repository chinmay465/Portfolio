import { describe, expect, it } from 'vitest'
import { resolveLink, type LinkKind } from '../lib/links'
import { CITIES, PAPERS, type CityId, type IssueDate } from './papers'

/*
 * Every paper's deep links, pinned to the exact URLs the publisher's epaper site
 * expects. The URLs are written out by hand rather than built with the same code,
 * so a change to a builder, a city code or the date format shows up here as a
 * failing test in CI instead of a broken link on the live site.
 */

// Single-digit month and day, so zero-padding is checked too.
const JAN_5: IssueDate = { y: 2027, m: 1, d: 5 }
const NOV_17: IssueDate = { y: 2026, m: 11, d: 17 }

interface Expected {
  /** What a city link opens: that day's issue, or the city's latest issue. */
  kind: Exclude<LinkKind, 'home'>
  /** Every city with an edition link, and the URL it opens for JAN_5. */
  jan5: Partial<Record<CityId, string>>
  /** One city's URL for NOV_17, to show the picked date reaches the link (or doesn't). */
  nov17: [CityId, string]
}

const EXPECTED: Record<string, Expected | null> = {
  sakal: {
    kind: 'dated',
    jan5: {
      pune: 'https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Pune/Main/2027-01-05',
      mumbai: 'https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Mumbai/Main/2027-01-05',
      kolhapur: 'https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Kolhapur/Main/2027-01-05',
      nashik: 'https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Nashik/Main/2027-01-05',
      nagpur: 'https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Nagpur/Main/2027-01-05',
      solapur: 'https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Solapur/Main/2027-01-05',
      satara: 'https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Satara/Main/2027-01-05',
      sangli: 'https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Sangli/Main/2027-01-05',
      ahilyanagar: 'https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Nagar/Main/2027-01-05',
      sambhajinagar: 'https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Chh_Sambhajinagar/Main/2027-01-05',
      jalgaon: 'https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Jalgaon/Main/2027-01-05',
      akola: 'https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Akola/Main/2027-01-05',
      nanded: 'https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Nanded/Main/2027-01-05',
      dhule: 'https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Dhule/Main/2027-01-05',
      ratnagiri: 'https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Ratnagiri/Main/2027-01-05',
      sindhudurg: 'https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Sindhudurg/Main/2027-01-05',
      belagavi: 'https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Belgaum/Main/2027-01-05',
    },
    nov17: ['pune', 'https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Pune/Main/2026-11-17'],
  },
  lokmat: {
    kind: 'dated',
    jan5: {
      mumbai: 'https://epaper.lokmat.com/main-editions/Mumbai%20Main/2027-01-05/1',
      pune: 'https://epaper.lokmat.com/main-editions/Pune%20Main/2027-01-05/1',
      nagpur: 'https://epaper.lokmat.com/main-editions/Nagpur%20Main/2027-01-05/1',
      sambhajinagar: 'https://epaper.lokmat.com/main-editions/Chhatrapati%20Sambhajinagar%20Main/2027-01-05/1',
      kolhapur: 'https://epaper.lokmat.com/main-editions/Kolhapur%20Main/2027-01-05/1',
      nashik: 'https://epaper.lokmat.com/main-editions/Nashik%20Main/2027-01-05/1',
      jalgaon: 'https://epaper.lokmat.com/main-editions/Jalgaon%20Main/2027-01-05/1',
      akola: 'https://epaper.lokmat.com/main-editions/Akola%20Main/2027-01-05/1',
      solapur: 'https://epaper.lokmat.com/main-editions/Solapur%20Main/2027-01-05/1',
      ahilyanagar: 'https://epaper.lokmat.com/main-editions/Ahilyanagar%20Main/2027-01-05/1',
      goa: 'https://epaper.lokmat.com/main-editions/Goa%20Main/2027-01-05/1',
    },
    nov17: ['nagpur', 'https://epaper.lokmat.com/main-editions/Nagpur%20Main/2026-11-17/1'],
  },
  'maharashtra-times': {
    kind: 'latest',
    jan5: {
      pune: 'https://epaper.indiatimes.com/timesepaper/publication-maharashtra-times,city-pune.cms',
      nashik: 'https://epaper.indiatimes.com/timesepaper/publication-maharashtra-times,city-nashik.cms',
    },
    nov17: ['pune', 'https://epaper.indiatimes.com/timesepaper/publication-maharashtra-times,city-pune.cms'],
  },
  loksatta: {
    kind: 'latest',
    jan5: {
      mumbai: 'https://epaper.loksatta.com/t/92/latest/Mumbai',
      pune: 'https://epaper.loksatta.com/t/643/latest/Pune',
      nagpur: 'https://epaper.loksatta.com/t/8490/latest/Nagpur',
      nashik: 'https://epaper.loksatta.com/t/5356/latest/Nasik',
      sambhajinagar: 'https://epaper.loksatta.com/t/28138/latest/Chhatrapati-Sambhajinagar',
      ahilyanagar: 'https://epaper.loksatta.com/t/28139/latest/Ahilyanagar',
    },
    nov17: ['mumbai', 'https://epaper.loksatta.com/t/92/latest/Mumbai'],
  },
  pudhari: {
    kind: 'dated',
    jan5: {
      pune: 'https://epaper.pudhari.news/edition/Pune/PUDHARI_PUN/PUDHARI_PUN_20270105/page/1',
      kolhapur: 'https://epaper.pudhari.news/edition/Kolhapur/PUDHARI_KOL/PUDHARI_KOL_20270105/page/1',
      mumbai: 'https://epaper.pudhari.news/edition/Mumbai/PUDHARI_MUM/PUDHARI_MUM_20270105/page/1',
      thane: 'https://epaper.pudhari.news/edition/Thane/PUDHARI_THE/PUDHARI_THE_20270105/page/1',
      ahilyanagar: 'https://epaper.pudhari.news/edition/Ahilyanagar/PUDHARI_AHM/PUDHARI_AHM_20270105/page/1',
    },
    nov17: ['kolhapur', 'https://epaper.pudhari.news/edition/Kolhapur/PUDHARI_KOL/PUDHARI_KOL_20261117/page/1'],
  },
  // Punya Nagari has no edition links yet: every city opens the epaper home.
  'punya-nagari': null,
  'tarun-bharat': {
    kind: 'latest',
    jan5: {
      belagavi: 'https://epaper.tarunbharat.com/t/503',
      goa: 'https://epaper.tarunbharat.com/t/505',
      sindhudurg: 'https://epaper.tarunbharat.com/t/28240',
      kolhapur: 'https://epaper.tarunbharat.com/t/31522',
      sangli: 'https://epaper.tarunbharat.com/t/31523',
      satara: 'https://epaper.tarunbharat.com/t/31526',
      ratnagiri: 'https://epaper.tarunbharat.com/t/31525',
      mumbai: 'https://epaper.tarunbharat.com/t/31496',
      solapur: 'https://epaper.tarunbharat.com/t/31527',
    },
    nov17: ['belagavi', 'https://epaper.tarunbharat.com/t/503'],
  },
}

const ALL_CITIES = Object.keys(CITIES) as CityId[]

describe.each(PAPERS.map((p) => [p.name.en, p] as const))('%s deep links', (_name, paper) => {
  const expected = EXPECTED[paper.id]
  const linked = Object.keys(expected?.jan5 ?? {}) as CityId[]

  it('has its links pinned in this file', () => {
    expect(EXPECTED, `add the URLs for "${paper.id}" to EXPECTED`).toHaveProperty([paper.id])
  })

  it('opens each city edition at its exact publisher URL', () => {
    // A new or removed city code has to come with a pinned URL here.
    expect(Object.keys(paper.editions ?? {}).sort()).toEqual([...linked].sort())
    for (const city of linked) {
      expect(resolveLink(paper, city, JAN_5), city).toEqual({ href: expected!.jan5[city], kind: expected!.kind })
    }
  })

  it(expected?.kind === 'dated' ? 'puts the picked date in the link' : 'ignores the picked date', () => {
    if (!expected) {
      expect(resolveLink(paper, paper.hq, NOV_17)).toEqual(resolveLink(paper, paper.hq, JAN_5))
      return
    }
    const [city, href] = expected.nov17
    expect(resolveLink(paper, city, NOV_17)).toEqual({ href, kind: expected.kind })
  })

  it('opens the epaper home with no city, or for a city without an edition link', () => {
    expect(resolveLink(paper, null, JAN_5)).toEqual({ href: paper.url, kind: 'home' })
    for (const city of ALL_CITIES.filter((c) => !linked.includes(c))) {
      expect(resolveLink(paper, city, JAN_5), city).toEqual({ href: paper.url, kind: 'home' })
    }
  })
})

describe('pinned links', () => {
  it('cover exactly the papers in the catalogue', () => {
    expect(Object.keys(EXPECTED).sort()).toEqual(PAPERS.map((p) => p.id).sort())
  })

  it('are well-formed https URLs that survive a round trip through URL', () => {
    for (const paper of PAPERS) {
      const hrefs = [paper.url, ...Object.values(EXPECTED[paper.id]?.jan5 ?? {})]
      for (const href of hrefs) {
        const url = new URL(href)
        expect(url.protocol, href).toBe('https:')
        expect(url.href, href).toBe(href)
      }
    }
  })
})
