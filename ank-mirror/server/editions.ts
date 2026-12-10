import type { CityId } from './catalogue.ts'
import { SiteRefused } from './polite.ts'
import type { FetchedPage } from './sources/sakal.ts'

export type OpenResult =
  | { status: 'ok'; pages: number; done: boolean }
  | { status: 'empty' | 'refused' | 'error'; note: string }

export interface EditionStatus {
  /** Pages downloaded so far (always pages 1..pages). */
  pages: number
  /** True once every free page is in, or the fetch stopped. */
  done: boolean
}

interface Held {
  pages: FetchedPage[]
  done: boolean
  lastUsed: number
  /** Resolves when page 1 is in or the fetch ends, for whoever opened the edition. */
  first: Promise<OpenResult>
  /** Page requests waiting for a page that's still downloading. */
  waiters: Set<() => void>
}

export interface EditionsOptions {
  /** Gets an edition's free pages from the publisher, handing each one over as it arrives. */
  load: (paper: string, city: CityId, edition: string, date: string, onPage: (page: FetchedPage) => void) => Promise<unknown>
  /** How long an opened edition stays in memory after its last page view. */
  idleMs?: number
  /** Editions held at once; the least recently read one is dropped first. */
  maxHeld?: number
  /** Longest a page request waits for its page to finish downloading. */
  pageWaitMs?: number
  now?: () => number
}

/**
 * Holds the editions being read, in memory only. Nothing is written to disk or a
 * database. Opening an edition starts its download; the reader opens as soon as
 * page 1 is in, and the other pages keep downloading in the background. A page
 * that's still on its way is served the moment it arrives. An edition is dropped
 * after it sits idle (or when the server restarts).
 */
export class Editions {
  private held = new Map<string, Held>()
  private load: EditionsOptions['load']
  private idleMs: number
  private maxHeld: number
  private pageWaitMs: number
  private now: () => number

  constructor(opts: EditionsOptions) {
    this.load = opts.load
    this.idleMs = opts.idleMs ?? 30 * 60 * 1000
    this.maxHeld = opts.maxHeld ?? 2
    this.pageWaitMs = opts.pageWaitMs ?? 60_000
    this.now = opts.now ?? Date.now
  }

  /** Starts the download (once, even if opened twice) and answers when page 1 is ready. */
  async open(paper: string, city: CityId, edition: string, date: string): Promise<OpenResult> {
    this.sweep()
    const key = keyOf(paper, city, edition, date)
    const known = this.held.get(key)
    if (known) {
      known.lastUsed = this.now()
      const first = await known.first
      return first.status === 'ok' ? { status: 'ok', pages: known.pages.length, done: known.done } : first
    }
    return this.start(key, paper, city, edition, date).first
  }

  /** How far the download has got, or null if the edition isn't open. */
  status(paper: string, city: CityId, edition: string, date: string): EditionStatus | null {
    this.sweep()
    const held = this.held.get(keyOf(paper, city, edition, date))
    if (!held) return null
    held.lastUsed = this.now()
    return { pages: held.pages.length, done: held.done }
  }

  /** A page, waiting for it if it's still downloading. Null if it doesn't exist. */
  async page(paper: string, city: CityId, edition: string, date: string, n: number): Promise<FetchedPage | null> {
    this.sweep()
    const held = this.held.get(keyOf(paper, city, edition, date))
    if (!held) return null
    held.lastUsed = this.now()
    const deadline = Date.now() + this.pageWaitMs
    for (;;) {
      const page = held.pages.find((p) => p.n === n)
      if (page || held.done) return page ?? null
      const left = deadline - Date.now()
      if (left <= 0) return null
      await new Promise<void>((resolve) => {
        const wake = () => { clearTimeout(timer); held.waiters.delete(wake); resolve() }
        const timer = setTimeout(wake, left)
        held.waiters.add(wake)
      })
      held.lastUsed = this.now()
    }
  }

  /** Editions in memory right now (for tests and the health check). */
  get size(): number {
    return this.held.size
  }

  private start(key: string, paper: string, city: CityId, edition: string, date: string): Held {
    let settleFirst!: (result: OpenResult) => void
    const held: Held = {
      pages: [],
      done: false,
      lastUsed: this.now(),
      first: new Promise<OpenResult>((resolve) => { settleFirst = resolve }),
      waiters: new Set(),
    }
    const notify = () => { for (const wake of [...held.waiters]) wake() }
    this.held.set(key, held)
    this.trim(key)

    const onPage = (page: FetchedPage) => {
      held.pages.push(page)
      held.lastUsed = this.now()
      if (held.pages.length === 1) settleFirst({ status: 'ok', pages: 1, done: false })
      notify()
    }
    const finish = (failure: OpenResult | null) => {
      held.done = true
      if (!held.pages.length) {
        // Nothing to read: keep nothing.
        if (this.held.get(key) === held) this.held.delete(key)
        settleFirst(failure ?? { status: 'empty', note: 'Not published for that date.' })
      } else {
        settleFirst({ status: 'ok', pages: held.pages.length, done: true })
      }
      notify()
    }
    this.load(paper, city, edition, date, onPage).then(
      () => finish(null),
      (err: unknown) => finish(
        err instanceof SiteRefused
          ? { status: 'refused', note: `The site said no (${err.message.split(': ').pop()}), so it isn’t fetched.` }
          : { status: 'error', note: 'Couldn’t reach the site. Try again in a bit.' },
      ),
    )
    return held
  }

  /** Keeps only the most recently read editions, never dropping the one just opened. */
  private trim(keep: string) {
    while (this.held.size > this.maxHeld) {
      const oldest = [...this.held.entries()].filter(([k]) => k !== keep).sort((a, b) => a[1].lastUsed - b[1].lastUsed)[0]
      if (!oldest) break
      this.held.delete(oldest[0])
      for (const wake of [...oldest[1].waiters]) wake()
    }
  }

  private sweep() {
    const cutoff = this.now() - this.idleMs
    for (const [key, held] of this.held) if (held.lastUsed < cutoff && held.done) this.held.delete(key)
  }
}

const keyOf = (paper: string, city: CityId, edition: string, date: string) => `${paper}/${city}/${edition}/${date}`

/** Today's date in India, YYYY-MM-DD. */
export function todayInIndia(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now)
}

/** Today and the days before it, newest first. */
export function recentDates(days: number, now = new Date()): string[] {
  const [y, m, d] = todayInIndia(now).split('-').map(Number)
  return Array.from({ length: days }, (_, i) => new Date(Date.UTC(y, m - 1, d - i)).toISOString().slice(0, 10))
}
