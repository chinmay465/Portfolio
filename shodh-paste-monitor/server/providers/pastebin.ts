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

/** Whole number within [min, max], or `fallback` when `value` isn't a number. */
function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Math.floor(Number(value))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}

export function createPastebinProvider(opts: PastebinOptions = {}): Provider {
  // The scraping API lists at most 250 pastes per call.
  const limit = clampInt(opts.limit, 1, 250, 100)
  const maxItemsPerPoll = clampInt(opts.maxItemsPerPoll, 1, 100, 25)
  const userAgent = typeof opts.userAgent === 'string' && opts.userAgent.trim() ? opts.userAgent.trim().slice(0, 200) : 'shodh-paste-monitor'
  const headers = { 'User-Agent': userAgent }
  return {
    name: 'pastebin',
    async fetchRecent(): Promise<Paste[]> {
      const res = await fetch(`${SCRAPE_URL}?limit=${limit}`, { headers, signal: AbortSignal.timeout(20_000) })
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

      const out: Paste[] = []
      for (const it of (items as PastebinItem[]).filter((i) => typeof i?.key === 'string').slice(0, maxItemsPerPoll)) {
        let content = ''
        try {
          const r = await fetch(`${ITEM_URL}?i=${encodeURIComponent(it.key)}`, { headers, signal: AbortSignal.timeout(20_000) })
          if (r.ok) content = await r.text()
        } catch {
          // keep the metadata even if the body fetch failed
        }
        out.push({
          id: it.key,
          title: it.title || '(untitled)',
          url: it.full_url ?? null,
          content,
          timestamp: Number(it.date) > 0 ? Number(it.date) * 1000 : Date.now(),
        })
      }
      return out
    },
  }
}
