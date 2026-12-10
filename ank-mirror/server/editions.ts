import type { CityId } from './catalogue.ts'
import { SiteRefused } from './polite.ts'
import type { FetchedPage } from './sources/sakal.ts'

export type OpenResult =
  | { status: 'ok'; pages: number }
  | { status: 'empty' | 'refused' | 'error'; note: string }

interface Held {
  pages: FetchedPage[]
  lastUsed: number
}

export interface EditionsOptions {
  /** Gets an edition's free pages from the publisher. */
  load: (paper: string, city: CityId, edition: string, date: string) => Promise<FetchedPage[]>
  /** How long an opened edition stays in memory after its last page view. */
  idleMs?: number
  /** Editions held at once; the least recently read one is dropped first. */
  maxHeld?: number
  now?: () => number
}

/**
 * Holds the editions being read, in memory only. Nothing is written to disk or a
 * database. An edition is fetched whole when it's opened, kept while it's being
 * read, and dropped after it sits idle (or when the server restarts).
 */
export class Editions {
  private held = new Map<string, Held>()
  private loading = new Map<string, Promise<OpenResult>>()
  private load: EditionsOptions['load']
  private idleMs: number
  private maxHeld: number
  private now: () => number

  constructor(opts: EditionsOptions) {
    this.load = opts.load
    this.idleMs = opts.idleMs ?? 30 * 60 * 1000
    this.maxHeld = opts.maxHeld ?? 2
    this.now = opts.now ?? Date.now
  }

  /** Fetches the edition (once, even if opened twice at the same moment). */
  open(paper: string, city: CityId, edition: string, date: string): Promise<OpenResult> {
    this.sweep()
    const key = `${paper}/${city}/${edition}/${date}`
    const ready = this.held.get(key)
    if (ready) {
      ready.lastUsed = this.now()
      return Promise.resolve({ status: 'ok', pages: ready.pages.length })
    }
    let pending = this.loading.get(key)
    if (!pending) {
      pending = this.fetch(key, paper, city, edition, date).finally(() => this.loading.delete(key))
      this.loading.set(key, pending)
    }
    return pending
  }

  page(paper: string, city: CityId, edition: string, date: string, n: number): FetchedPage | null {
    this.sweep()
    const held = this.held.get(`${paper}/${city}/${edition}/${date}`)
    if (!held) return null
    held.lastUsed = this.now()
    return held.pages.find((p) => p.n === n) ?? null
  }

  /** Editions in memory right now (for tests and the health check). */
  get size(): number {
    return this.held.size
  }

  private async fetch(key: string, paper: string, city: CityId, edition: string, date: string): Promise<OpenResult> {
    try {
      const pages = await this.load(paper, city, edition, date)
      if (!pages.length) return { status: 'empty', note: 'Not published for that date.' }
      this.held.set(key, { pages, lastUsed: this.now() })
      while (this.held.size > this.maxHeld) {
        const oldest = [...this.held.entries()].sort((a, b) => a[1].lastUsed - b[1].lastUsed)[0]
        this.held.delete(oldest[0])
      }
      return { status: 'ok', pages: pages.length }
    } catch (err) {
      if (err instanceof SiteRefused) return { status: 'refused', note: `The site said no (${err.message.split(': ').pop()}), so it isn’t fetched.` }
      return { status: 'error', note: 'Couldn’t reach the site. Try again in a bit.' }
    }
  }

  private sweep() {
    const cutoff = this.now() - this.idleMs
    for (const [key, held] of this.held) if (held.lastUsed < cutoff) this.held.delete(key)
  }
}

/** Today's date in India, YYYY-MM-DD. */
export function todayInIndia(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now)
}

/** Today and the days before it, newest first. */
export function recentDates(days: number, now = new Date()): string[] {
  const [y, m, d] = todayInIndia(now).split('-').map(Number)
  return Array.from({ length: days }, (_, i) => new Date(Date.UTC(y, m - 1, d - i)).toISOString().slice(0, 10))
}
