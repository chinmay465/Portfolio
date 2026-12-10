import { SAKAL_LOCATIONS } from '../catalogue.ts'
import type { CityId } from '../catalogue.ts'
import { PoliteClient } from '../polite.ts'

const READER = 'https://epaper.esakal.com/smartepaper/ui/home.aspx'
const READER_HOST = 'epaper.esakal.com'
/** Sakal's reader shows each page as a JPEG from its own S3 bucket. Only that host is accepted. */
export const IMAGE_HOST = 'epaper-sakal-application.s3.ap-south-1.amazonaws.com'
const MAX_PAGES = 40
/** Page images download a few at a time once the edition is opened. */
const IMAGE_CONCURRENCY = 4

export interface FetchedPage {
  n: number
  mime: string
  bytes: Buffer
}

/** A client set up for Sakal: 3 s between reader pages, no wait between image downloads. */
export function sakalClient(fetchImpl?: typeof fetch, sleep?: (ms: number) => Promise<void>): PoliteClient {
  return new PoliteClient({ fetchImpl, sleep, hostDelays: { [IMAGE_HOST]: 0 } })
}

export function readerUrl(location: string, isoDate: string, page: number): string {
  const q = `${location}/Main/${isoDate}${page > 1 ? `/${page}` : ''}`
  return `${READER}?q=${q}`
}

/** The full-page image the reader page shows, or null if it shows none. */
export function findPageImage(html: string): string | null {
  const re = /https:\/\/epaper-sakal-application\.s3\.ap-south-1\.amazonaws\.com\/EpaperData\/[^"'\s<>]+?\.jpe?g/gi
  for (const match of html.matchAll(re)) {
    const url = new URL(match[0])
    if (url.host === IMAGE_HOST && /_FL\.jpe?g$/i.test(url.pathname)) return url.href
  }
  return null
}

/** Page count from the reader's page picker, when the HTML includes it. */
export function findPageCount(html: string): number | null {
  const select = /<select[^>]*(?:id|name)="[^"]*page[^"]*"[^>]*>([\s\S]*?)<\/select>/i.exec(html)
  if (!select) return null
  const count = (select[1].match(/<option\b/gi) ?? []).length
  return count > 0 ? Math.min(count, MAX_PAGES) : null
}

/**
 * Page n's image, worked out from page 1's. Sakal numbers its Main pages
 * …_GN_0101_FL.jpg, …_GN_0102_FL.jpg and so on.
 */
export function pageImageFrom(first: string, n: number): string | null {
  const m = /^(.*_)01(\d{2})(_FL\.jpe?g)$/i.exec(first)
  if (!m || m[2] !== '01') return null
  return `${m[1]}01${String(n).padStart(2, '0')}${m[3]}`
}

/**
 * Gets one city's whole Main edition for one date, all at once: one visit to the
 * reader for page 1, then every page image straight from Sakal's image host.
 * If a page's image isn't where the pattern says, that page's reader view is
 * opened to find it. Nothing is written anywhere; the caller decides how long
 * to hold the pages.
 */
export async function fetchSakal(client: PoliteClient, city: CityId, isoDate: string): Promise<FetchedPage[]> {
  const location = SAKAL_LOCATIONS[city]
  if (!location) return []
  const html = await client.getText(readerUrl(location, isoDate, 1))
  const first = findPageImage(html)
  // The edition for that date must be the one the page shows.
  const [y, m, d] = isoDate.split('-')
  if (!first || !first.includes(`/${y}/${m}/${d}/`)) return []
  const total = findPageCount(html)

  const download = async (url: string): Promise<{ mime: string; bytes: Buffer } | null> => {
    const res = await client.get(url, READER_HOST, { missingOk: true })
    if (!res.ok) return null
    const mime = res.headers.get('content-type') ?? 'image/jpeg'
    if (!mime.startsWith('image/')) return null
    return { mime, bytes: Buffer.from(await res.arrayBuffer()) }
  }

  const viaReader = async (n: number) => {
    const page = findPageImage(await client.getText(readerUrl(location, isoDate, n)))
    return page && page.includes(`/${y}/${m}/${d}/`) ? download(page) : null
  }

  const getPage = async (n: number) => {
    const guess = n === 1 ? first : pageImageFrom(first, n)
    const got = guess ? await download(guess) : null
    // Only open the reader for a page we know exists.
    if (got || total === null) return got
    return viaReader(n)
  }

  const pages: FetchedPage[] = []
  if (total !== null) {
    // Known page count: download every page, a few at a time.
    const results: (FetchedPage | null)[] = new Array(total).fill(null)
    let next = 1
    const worker = async () => {
      while (next <= total) {
        const n = next++
        const got = await getPage(n)
        if (got) results[n - 1] = { n, ...got }
      }
    }
    await Promise.all(Array.from({ length: Math.min(IMAGE_CONCURRENCY, total) }, worker))
    for (const page of results) {
      if (!page) break // keep pages in order; stop at the first gap
      pages.push(page)
    }
  } else {
    // Unknown count: follow the pattern until a page isn't there.
    for (let n = 1; n <= MAX_PAGES; n++) {
      const got = await getPage(n)
      if (!got) break
      pages.push({ n, ...got })
    }
  }
  return pages
}
