// Made-up listings for the Gaadi Radar demo. The real app reads public listing pages of
// Indian used car and bike sites; nothing here comes from a real listing.

export type SiteId = 'olx' | 'cars24' | 'spinny' | 'cardekho' | 'carwale' | 'droom'

export const SITES: { id: SiteId; name: string }[] = [
  { id: 'olx', name: 'OLX' },
  { id: 'cars24', name: 'Cars24' },
  { id: 'spinny', name: 'Spinny' },
  { id: 'cardekho', name: 'CarDekho' },
  { id: 'carwale', name: 'CarWale' },
  { id: 'droom', name: 'Droom' },
]

export const siteName = (id: SiteId) => SITES.find((s) => s.id === id)?.name ?? id

export interface DemoListing {
  id: string
  site: SiteId
  title: string
  year: number
  km: number
  /** Asking price in rupees. */
  price: number
  /** The asking price before a drop, if it dropped. */
  was?: number
  /** Hours since the drop. */
  droppedHoursAgo?: number
  locality: string
  fuel: 'Petrol' | 'Diesel' | 'CNG'
  /** Hours since the app first saw it. */
  seenHoursAgo: number
}

export interface DemoSearch {
  maxPrice: number
  /** Undefined means any km. */
  maxKm?: number
  minYear: number
  sites: SiteId[]
}

export const DEFAULT_SEARCH: DemoSearch = {
  maxPrice: 600_000,
  maxKm: 80_000,
  minYear: 2016,
  sites: SITES.map((s) => s.id),
}

/** Minutes since the last check when the demo opens. */
export const LAST_CHECK_MINUTES = 12

export const LISTINGS: DemoListing[] = [
  { id: 'c24-2019-vxi', site: 'cars24', title: '2019 Maruti Swift VXI', year: 2019, km: 41_200, price: 515_000, locality: 'Wakad', fuel: 'Petrol', seenHoursAgo: 2 },
  { id: 'sp-2018-zxi', site: 'spinny', title: '2018 Maruti Swift ZXi', year: 2018, km: 52_000, price: 468_000, was: 495_000, droppedHoursAgo: 8, locality: 'Hinjewadi', fuel: 'Petrol', seenHoursAgo: 30 },
  { id: 'cd-2018-zxi', site: 'cardekho', title: '2018 Maruti Suzuki Swift ZXi', year: 2018, km: 51_800, price: 482_000, locality: 'Baner', fuel: 'Petrol', seenHoursAgo: 50 },
  { id: 'olx-2017-vdi', site: 'olx', title: 'Maruti Swift VDI 2017, single owner', year: 2017, km: 78_000, price: 385_000, locality: 'Kothrud', fuel: 'Diesel', seenHoursAgo: 5 },
  { id: 'cw-2020-amt', site: 'carwale', title: '2020 Maruti Suzuki Swift ZXi Plus AMT', year: 2020, km: 33_500, price: 590_000, locality: 'Kharadi', fuel: 'Petrol', seenHoursAgo: 70 },
  { id: 'dr-2017-lxi', site: 'droom', title: '2017 Maruti Suzuki Swift LXi', year: 2017, km: 64_000, price: 360_000, was: 380_000, droppedHoursAgo: 26, locality: 'Hadapsar', fuel: 'Petrol', seenHoursAgo: 100 },
  { id: 'olx-2016-vxi', site: 'olx', title: 'Swift 2016 VXI petrol, new tyres', year: 2016, km: 76_000, price: 335_000, locality: 'Pimple Saudagar', fuel: 'Petrol', seenHoursAgo: 120 },
  { id: 'c24-2018-amt', site: 'cars24', title: '2018 Maruti Swift VXI AMT', year: 2018, km: 46_300, price: 498_000, locality: 'Viman Nagar', fuel: 'Petrol', seenHoursAgo: 140 },
  { id: 'sp-2019-zxip', site: 'spinny', title: '2019 Maruti Swift ZXi Plus', year: 2019, km: 38_000, price: 572_000, was: 585_000, droppedHoursAgo: 52, locality: 'Aundh', fuel: 'Petrol', seenHoursAgo: 160 },
  { id: 'cd-2017-vxi', site: 'cardekho', title: '2017 Maruti Suzuki Swift VXI', year: 2017, km: 59_900, price: 405_000, locality: 'Chinchwad', fuel: 'Petrol', seenHoursAgo: 200 },
  { id: 'cw-2016-zxi', site: 'carwale', title: '2016 Maruti Suzuki Swift ZXi', year: 2016, km: 69_000, price: 349_000, locality: 'Pashan', fuel: 'Petrol', seenHoursAgo: 220 },
  { id: 'olx-2019-cng', site: 'olx', title: 'Maruti Swift 2019 VXI CNG', year: 2019, km: 61_000, price: 455_000, locality: 'Moshi', fuel: 'CNG', seenHoursAgo: 1 },
  { id: 'c24-2021-zxi', site: 'cars24', title: '2021 Maruti Swift ZXi', year: 2021, km: 24_000, price: 655_000, locality: 'Baner', fuel: 'Petrol', seenHoursAgo: 90 },
  { id: 'olx-2014-vdi', site: 'olx', title: 'Swift VDI 2014, well kept', year: 2014, km: 112_000, price: 265_000, locality: 'Nigdi', fuel: 'Diesel', seenHoursAgo: 40 },
]

/** What the first press of Check now finds: one new listing and one price drop. */
export const CHECK_NEW: DemoListing = {
  id: 'c24-2019-vxi-baner',
  site: 'cars24',
  title: '2019 Maruti Swift VXI',
  year: 2019,
  km: 36_400,
  price: 525_000,
  locality: 'Baner',
  fuel: 'Petrol',
  seenHoursAgo: 0,
}
export const CHECK_DROP = { id: 'c24-2018-amt', price: 479_000 }

/** Listings the app first saw this recently are marked New. */
export const NEW_HOURS = 6

export interface DemoAlert {
  id: string
  type: 'new' | 'drop'
  listing: DemoListing
  hoursAgo: number
}

/** The alerts already in the app when the demo opens: recent new listings and every drop. */
export function initialAlerts(listings: DemoListing[]): DemoAlert[] {
  const alerts: DemoAlert[] = []
  for (const l of listings) {
    if (l.seenHoursAgo <= NEW_HOURS) alerts.push({ id: `new:${l.id}`, type: 'new', listing: l, hoursAgo: l.seenHoursAgo })
    if (l.was !== undefined && l.droppedHoursAgo !== undefined) alerts.push({ id: `drop:${l.id}`, type: 'drop', listing: l, hoursAgo: l.droppedHoursAgo })
  }
  return alerts.sort((a, b) => a.hoursAgo - b.hoursAgo)
}

/** Two listings on different sites are one vehicle when year, km and price are this close. */
export function sameVehicle(a: DemoListing, b: DemoListing): boolean {
  if (a.site === b.site || a.year !== b.year) return false
  const kmClose = Math.abs(a.km - b.km) <= Math.max(1_000, 0.03 * Math.max(a.km, b.km))
  const priceClose = Math.abs(a.price - b.price) <= 0.07 * Math.max(a.price, b.price)
  return kmClose && priceClose
}

export function matches(l: DemoListing, s: DemoSearch): boolean {
  return s.sites.includes(l.site) && l.price <= s.maxPrice && (s.maxKm === undefined || l.km <= s.maxKm) && l.year >= s.minYear
}

export interface Row {
  main: DemoListing
  /** The same vehicle on other sites, at the same or a higher price. */
  also: DemoListing[]
}

/** Groups the listings that fit the search, one row per vehicle, the cheapest listing as its main one. */
export function rowsFor(listings: DemoListing[], s: DemoSearch): Row[] {
  const fit = listings.filter((l) => matches(l, s))
  const rows: Row[] = []
  for (const l of [...fit].sort((a, b) => a.price - b.price)) {
    const row = rows.find((r) => r.also.every((x) => x.site !== l.site) && sameVehicle(r.main, l))
    if (row) row.also.push(l)
    else rows.push({ main: l, also: [] })
  }
  return rows
}

export type Verdict = 'good' | 'fair' | 'high'
export interface Fair {
  diffPct: number
  verdict: Verdict
}

/**
 * A rough fair-price hint, as in the app: other listings within a year, each adjusted 8% a year
 * and 2% per 10,000 km, the median taken, and at least 4 of them needed.
 */
export function fairPrice(target: DemoListing, all: DemoListing[]): Fair | undefined {
  const comps = all.filter((l) => l.id !== target.id && Math.abs(l.year - target.year) <= 1)
  if (comps.length < 4) return undefined
  const adjusted = comps
    .map((c) => {
      const byYear = c.price * Math.pow(1.08, target.year - c.year)
      const factor = Math.min(1.3, Math.max(0.7, 1 - (0.02 * (target.km - c.km)) / 10_000))
      return byYear * factor
    })
    .sort((a, b) => a - b)
  const mid = Math.floor(adjusted.length / 2)
  const expected = adjusted.length % 2 ? adjusted[mid] : (adjusted[mid - 1] + adjusted[mid]) / 2
  const diffPct = Math.round(((target.price - expected) / expected) * 100)
  return { diffPct, verdict: diffPct <= -8 ? 'good' : diffPct >= 8 ? 'high' : 'fair' }
}

/** ₹5.15 L, ₹85k */
export function formatPrice(rupees: number): string {
  if (rupees >= 100_000) return `₹${(rupees / 100_000).toFixed(2).replace(/\.?0+$/, '')} L`
  return `₹${Math.round(rupees / 1_000)}k`
}

/** 41,200 km, in Indian digit grouping. */
export function formatKm(km: number): string {
  return `${km.toLocaleString('en-IN')} km`
}

export function ago(hours: number): string {
  if (hours < 1) return 'just now'
  if (hours < 24) return `${hours} h ago`
  return `${Math.round(hours / 24)} d ago`
}
