import { PAPERS } from './catalogue.ts'
import type { CityId } from './catalogue.ts'
import { PoliteClient, SiteRefused } from './polite.ts'
import { fetchSakal } from './sources/sakal.ts'
import type { MirrorStore } from './store.ts'

export interface RunOptions {
  date: string
  cities: CityId[]
  keepDays: number
  client?: PoliteClient
  log?: (line: string) => void
}

export interface RunResult {
  saved: { paper: string; city: string; pages: number }[]
  skipped: { paper: string; city: string; why: string }[]
  requests: number
}

/** Today's date in India (the papers' own calendar), as YYYY-MM-DD. */
export function todayInIndia(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now)
}

/**
 * The daily run: for each mirrored paper and city, save the edition for `date`
 * unless it's already saved. A site that refuses stops being asked for the rest
 * of the run.
 */
export async function runOnce(store: MirrorStore, opts: RunOptions): Promise<RunResult> {
  const client = opts.client ?? new PoliteClient()
  const log = opts.log ?? ((line: string) => console.log(line))
  const result: RunResult = { saved: [], skipped: [], requests: 0 }
  for (const paper of PAPERS.filter((p) => p.mode === 'mirror')) {
    for (const city of opts.cities) {
      const existing = await store.edition(paper.id, city, opts.date)
      if (existing?.status === 'ok') {
        result.skipped.push({ paper: paper.id, city, why: 'already saved' })
        continue
      }
      try {
        const pages = paper.id === 'sakal' ? await fetchSakal(client, city, opts.date) : []
        const status = pages.length ? 'ok' : 'empty'
        await store.saveEdition(
          { paper: paper.id, city, date: opts.date, pages: pages.length, status, note: pages.length ? null : 'No edition found for this date yet.' },
          pages,
        )
        if (pages.length) result.saved.push({ paper: paper.id, city, pages: pages.length })
        else result.skipped.push({ paper: paper.id, city, why: 'no edition yet' })
        log(`${paper.id}/${city}/${opts.date}: ${pages.length} pages`)
      } catch (err) {
        const refused = err instanceof SiteRefused
        const note = err instanceof Error ? err.message.slice(0, 200) : String(err)
        await store.saveEdition({ paper: paper.id, city, date: opts.date, pages: 0, status: refused ? 'refused' : 'error', note }, [])
        result.skipped.push({ paper: paper.id, city, why: note })
        log(`${paper.id}/${city}/${opts.date}: ${refused ? 'refused' : 'failed'} (${note})`)
      }
    }
  }
  await store.prune(opts.date, opts.keepDays)
  result.requests = client.requests
  return result
}
