import type { Paste, Provider } from '../monitor.ts'

// Pastebin via its OFFICIAL scraping API.
//
// Important: this endpoint only works from an IP address that is whitelisted
// against a Pastebin PRO (lifetime) account. Scraping pastebin.com any other
// way violates their terms. If the IP isn't whitelisted the API returns an
// access error, which we surface instead of silently failing.
//
// Docs: https://pastebin.com/doc_scraping_api
//
// Never routed through Setu: the API only answers your whitelisted IP, so a
// rotating proxy would just get access errors.

const SCRAPE_URL = 'https://scrape.pastebin.com/api_scraping.php'
const ITEM_URL = 'https://scrape.pastebin.com/api_scrape_item.php'

interface PastebinItem {
  key: string
  title?: string
  full_url?: string
  date?: string
}

export interface PastebinOptions {
  limit?: number
  maxItemsPerPoll?: number
  userAgent?: string
}

/** Paste keys remembered, so a later poll never downloads the same body again. */
export const READ_MEMORY = 1000
/** Each paste body fetch, headers and body together, gives up after this long. */
export const ITEM_TIMEOUT_MS = 20_000

/** Whole number within [min, max], or `fallback` when `value` isn't a number. */
function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Math.floor(Number(value))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}

/** `fetchImpl` is for tests; it defaults to the global `fetch`. */
export function createPastebinProvider(opts: PastebinOptions = {}, fetchImpl: typeof fetch = fetch): Provider {
  // The scraping API lists at most 250 pastes per call.
  const limit = clampInt(opts.limit, 1, 250, 100)
  const maxItemsPerPoll = clampInt(opts.maxItemsPerPoll, 1, 100, 25)
  const userAgent = typeof opts.userAgent === 'string' && opts.userAgent.trim() ? opts.userAgent.trim().slice(0, 200) : 'shodh-paste-monitor'
  const headers = { 'User-Agent': userAgent }

  // Paste keys whose body has already been read, oldest first. A paste doesn't
  // change and the poller skips ids it has seen anyway, so reading one twice is
  // wasted traffic. A key still in the listing moves to the back, so it isn't
  // forgotten while it can still turn up.
  const read = new Set<string>()
  const remember = (key: string) => {
    read.delete(key)
    read.add(key)
    if (read.size > READ_MEMORY) read.delete(read.values().next().value as string)
  }

  return {
    name: 'pastebin',
    async fetchRecent(): Promise<Paste[]> {
      const res = await fetchImpl(`${SCRAPE_URL}?limit=${limit}`, { headers, signal: AbortSignal.timeout(20_000) })
      const text = await res.text()
      if (!res.ok || /does not have access|whitelist/i.test(text)) {
        throw new Error(
          'Pastebin scraping API not accessible — needs a PRO account with this server IP whitelisted (see README).',
        )
      }
      let items: unknown
      try {
        items = JSON.parse(text)
      } catch {
        items = null
      }
      if (!Array.isArray(items)) throw new Error('Unexpected Pastebin response (expected a JSON list).')

      // Skip pastes already read before fetching any body; the cap counts only new ones.
      const todo: PastebinItem[] = []
      const listed = new Set<string>()
      for (const it of items as PastebinItem[]) {
        if (typeof it?.key !== 'string' || listed.has(it.key)) continue
        listed.add(it.key)
        if (read.has(it.key)) remember(it.key)
        else if (todo.length < maxItemsPerPoll) todo.push(it)
      }

      const out: Paste[] = []
      for (const it of todo) {
        try {
          const r = await fetchImpl(`${ITEM_URL}?i=${encodeURIComponent(it.key)}`, { headers, signal: AbortSignal.timeout(ITEM_TIMEOUT_MS) })
          // Rate limited or a server error: try this paste again next poll.
          if (r.status === 429 || r.status >= 500) continue
          // Any other error answer is final. Don't emit an empty paste, or the
          // poller would mark it seen without ever reading its text.
          if (!r.ok) {
            remember(it.key)
            continue
          }
          const content = await r.text()
          remember(it.key)
          out.push({
            id: it.key,
            title: it.title || '(untitled)',
            url: it.full_url ?? null,
            content,
            timestamp: Number(it.date) > 0 ? Number(it.date) * 1000 : Date.now(),
          })
        } catch {
          // Network failure, timeout or a cut-off body: tried again next poll.
        }
      }
      return out
    },
  }
}
