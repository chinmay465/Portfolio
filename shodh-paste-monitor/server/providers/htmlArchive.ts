import * as cheerio from 'cheerio'
import type { Paste, Provider } from '../monitor.ts'
import { pickFetcher } from '../net.ts'
import type { Fetcher } from '../net.ts'

// Generic provider for any paste/forum site that publishes a public "archive"
// or "recent" page of links. You supply CSS selectors; it fetches the archive,
// extracts item links, then fetches each item and pulls out its text.
//
// Use this ONLY on sites whose terms of service and robots.txt permit it, and
// keep the poll interval polite. It is a monitoring tool, not a bulk harvester.

export interface HtmlArchiveOptions {
  name: string
  archiveUrl: string
  linkSelector: string
  baseUrl?: string
  contentSelector?: string
  maxItemsPerPoll?: number
  userAgent?: string
  /** Fetch through the Setu free-proxy hub (needs SETU_URL on the server). */
  viaSetu?: boolean
}

export const MAX_ITEMS_PER_POLL = 50
/**
 * Setu allows 60 relay calls a minute per IP, and every Shodh session shares
 * one outbound IP, so a proxied poll reads fewer item pages.
 */
export const MAX_ITEMS_PER_POLL_VIA_SETU = 10
/** Item pages remembered per source, so a later poll never downloads one again. */
export const FETCHED_MEMORY = 1000

function text(value: unknown, field: string, max: number, required: boolean): string {
  const v = typeof value === 'string' ? value.trim() : ''
  if (!v && required) throw new Error(`Custom HTML source: ${field} is required.`)
  if (v.length > max) throw new Error(`Custom HTML source: ${field} is too long (max ${max} characters).`)
  return v
}

function httpUrl(value: string, field: string): string {
  const url = URL.parse(value)
  if (!url || (url.protocol !== 'http:' && url.protocol !== 'https:')) {
    throw new Error(`Custom HTML source: ${field} must be an http:// or https:// URL.`)
  }
  return url.toString()
}

function selector(value: string, field: string): string {
  try {
    cheerio.load('')(value)
  } catch {
    throw new Error(`Custom HTML source: ${field} "${value}" is not a valid CSS selector.`)
  }
  return value
}

/** `fetcher` is for tests; by default it's chosen by `viaSetu`. */
export function createHtmlArchiveProvider(opts: HtmlArchiveOptions, fetcher?: Fetcher): Provider {
  const o = (opts && typeof opts === 'object' ? opts : {}) as Partial<Record<keyof HtmlArchiveOptions, unknown>>
  const name = text(o.name, 'name', 40, true)
  const archiveUrl = httpUrl(text(o.archiveUrl, 'archive URL', 2000, true), 'archive URL')
  const linkSelector = selector(text(o.linkSelector, 'link selector', 200, true), 'link selector')
  const contentSelector = selector(text(o.contentSelector, 'content selector', 200, false) || 'body', 'content selector')
  const base = text(o.baseUrl, 'base URL', 2000, false)
  const baseUrl = base ? httpUrl(base, 'base URL') : archiveUrl
  const viaSetu = o.viaSetu === true
  const cap = viaSetu ? MAX_ITEMS_PER_POLL_VIA_SETU : MAX_ITEMS_PER_POLL
  const maxItemsPerPoll = Math.min(cap, Math.max(1, Math.floor(Number(o.maxItemsPerPoll) || 20)))
  const userAgent = text(o.userAgent, 'user agent', 200, false) || 'shodh-paste-monitor'

  // Both fetchers refuse non-http(s) and non-public targets, so the archive URL
  // and every item link scraped from it are checked before anything is fetched.
  const get = fetcher ?? pickFetcher(viaSetu)
  const headers = { 'User-Agent': userAgent }

  // Item URLs already downloaded, oldest first. Paste pages don't change, and the
  // poller skips ids it has seen anyway, so fetching one twice is wasted traffic.
  // A URL still listed on the archive moves to the back, so it isn't forgotten
  // while it can still turn up.
  const fetched = new Set<string>()
  const remember = (url: string) => {
    fetched.delete(url)
    fetched.add(url)
    if (fetched.size > FETCHED_MEMORY) fetched.delete(fetched.values().next().value as string)
  }

  return {
    name: viaSetu ? `${name} via setu` : name,
    async fetchRecent(): Promise<Paste[]> {
      const res = await get(archiveUrl, { headers })
      if (!res.ok) throw new Error(`${name}: archive fetch returned ${res.status}${res.via ? ` (via ${res.via})` : ''}`)
      const $ = cheerio.load(res.text)

      const links: string[] = []
      $(linkSelector).each((_, el) => {
        const href = $(el).attr('href')
        if (href) links.push(href)
      })

      // Only web links: a page can carry javascript:, data: or mailto: hrefs.
      const listed = [
        ...new Set(
          links
            .map((h) => URL.parse(h, baseUrl))
            .filter((u): u is URL => u !== null && (u.protocol === 'http:' || u.protocol === 'https:'))
            .map((u) => u.toString()),
        ),
      ]
      const urls: string[] = []
      for (const url of listed) {
        if (fetched.has(url)) remember(url)
        else if (urls.length < maxItemsPerPoll) urls.push(url)
      }

      const out: Paste[] = []
      for (const url of urls) {
        try {
          const r = await get(url, { headers })
          // An answer, even an error page, is final; a network failure is tried again next poll.
          remember(url)
          if (!r.ok) continue
          const $$ = cheerio.load(r.text)
          const content = $$(contentSelector).text()
          out.push({
            id: url,
            title: titleOf(url),
            url,
            content,
            timestamp: Date.now(),
          })
        } catch {
          // skip this item, keep going
        }
      }
      return out
    },
  }
}

/** The last path segment plus any query, decoded, as a readable title (falls back to the URL). */
function titleOf(url: string): string {
  const { pathname, search } = new URL(url)
  const last = (pathname.split('/').filter(Boolean).pop() ?? '') + search
  if (!last) return url
  try {
    return decodeURIComponent(last)
  } catch {
    return last
  }
}
