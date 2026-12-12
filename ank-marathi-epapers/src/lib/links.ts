import type { CityId, IssueDate, Paper } from '../data/papers'
import { istDate } from './format'

/**
 * - `dated`: opens the chosen city's edition for the chosen date
 * - `latest`: opens the chosen city's edition, but the publisher's URL can't pick a date
 * - `home`: opens the paper's epaper home (no city picked, or no known link for that city)
 */
export type LinkKind = 'dated' | 'latest' | 'home'

export interface ResolvedLink {
  href: string
  kind: LinkKind
}

/** True when no city is picked or the paper publishes an edition for it. */
export function isAvailableIn(paper: Paper, city: CityId | null): boolean {
  return !city || paper.cities.includes(city)
}

export function resolveLink(paper: Paper, city: CityId | null, date: IssueDate): ResolvedLink {
  const edition = city ? paper.editions?.[city] : undefined
  if (!edition || !paper.editionUrl) return { href: paper.url, kind: 'home' }
  return {
    href: paper.editionUrl(edition, date),
    kind: paper.dated === false ? 'latest' : 'dated',
  }
}

/** Today's issue at instant `d`: the IST calendar date, since publishers date issues in IST. */
export function toIssueDate(d: Date): IssueDate {
  return istDate(d)
}

/** Parses an <input type="date"> value (YYYY-MM-DD). Returns null for anything else. */
export function parseIssueDate(value: string): IssueDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const [y, m, d] = match.slice(1).map(Number)
  // UTC, so the check can't be thrown off by a daylight-saving jump in the device's time zone.
  const check = new Date(Date.UTC(y, m - 1, d))
  return check.getUTCMonth() === m - 1 && check.getUTCDate() === d ? { y, m, d } : null
}
