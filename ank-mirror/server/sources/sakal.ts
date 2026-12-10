import { SAKAL_LOCATIONS } from '../catalogue.ts'
import type { CityId } from '../catalogue.ts'
import { PoliteClient } from '../polite.ts'

const READER = 'https://epaper.esakal.com/smartepaper/ui/home.aspx'
const READER_HOST = 'epaper.esakal.com'
/** Sakal's reader shows each page as a JPEG from its own S3 bucket. Only that host is accepted. */
export const IMAGE_HOST = 'epaper-sakal-application.s3.ap-south-1.amazonaws.com'
const MAX_PAGES = 40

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

/**
 * Page count from the reader's page picker: the <select> whose options are
 * exactly 1, 2, 3 … N. Matched by its options, not its id, so a renamed picker
 * still counts.
 */
export function findPageCount(html: string): number | null {
  let best: number | null = null
  for (const select of html.matchAll(/<select\b[^>]*>([\s\S]*?)<\/select>/gi)) {
    const labels = [...select[1].matchAll(/<option\b[^>]*>([\s\S]*?)<\/option>/gi)].map((o) => o[1].replace(/<[^>]*>/g, '').trim())
    if (labels.length && labels.every((label, i) => label === String(i + 1))) best = Math.max(best ?? 0, labels.length)
  }
  return best === null ? null : Math.min(best, MAX_PAGES)
}

/**
 * The next page's image, guessed from this page's: the last number before
 * _FL goes up by one, keeping its width. Sakal names pages in runs, for example
 * …_GN_0101_FL.jpg, …_GN_0102_FL.jpg, then …_DA_001_FL.jpg, …_DA_002_FL.jpg.
 * A guess that misses means a new run starts, found from that page's reader view.
 */
export function nextImageGuess(current: string): string | null {
  const m = /^(.*\D)(\d+)(_FL\.jpe?g)$/i.exec(current)
  if (!m) return null
  const next = String(Number(m[2]) + 1).padStart(m[2].length, '0')
  return `${m[1]}${next}${m[3]}`
}

/**
 * Gets one city's whole Main edition for one date, all at once when it's opened.
 * It reads page 1's reader view for the page count and first image, then walks
 * the pages: each image is guessed from the one before and downloaded straight
 * from Sakal's image host; when a guess misses (a new run of page names starts),
 * that page's reader view is opened to find its real image. It stops after the
 * last page in the picker, or, if the picker isn't there, when a page has no new
 * image. Nothing is written anywhere; the caller decides how long to hold it.
 */
export async function fetchSakal(client: PoliteClient, city: CityId, isoDate: string): Promise<FetchedPage[]> {
  const location = SAKAL_LOCATIONS[city]
  if (!location) return []
  const html = await client.getText(readerUrl(location, isoDate, 1))
  const first = findPageImage(html)
  // The edition for that date must be the one the page shows.
  const [y, m, d] = isoDate.split('-')
  const sameDate = (url: string | null): url is string => Boolean(url && url.includes(`/${y}/${m}/${d}/`))
  if (!sameDate(first)) return []
  const last = findPageCount(html) ?? MAX_PAGES

  const download = async (url: string): Promise<{ mime: string; bytes: Buffer } | null> => {
    const res = await client.get(url, READER_HOST, { missingOk: true })
    if (!res.ok) return null
    const mime = res.headers.get('content-type') ?? 'image/jpeg'
    if (!mime.startsWith('image/')) return null
    return { mime, bytes: Buffer.from(await res.arrayBuffer()) }
  }

  const pages: FetchedPage[] = []
  const seen = new Set<string>()
  let current = first
  for (let n = 1; n <= last; n++) {
    let url = n === 1 ? first : nextImageGuess(current)
    let got = url && !seen.has(url) ? await download(url) : null
    if (!got) {
      if (n === 1) break
      // The guess missed: ask the reader which image this page shows.
      const shown = findPageImage(await client.getText(readerUrl(location, isoDate, n)))
      // Past the last page the reader falls back to page 1, so a repeat means the end.
      if (!sameDate(shown) || seen.has(shown)) break
      url = shown
      got = await download(shown)
      if (!got) break
    }
    seen.add(url!)
    current = url!
    pages.push({ n, ...got })
  }
  return pages
}
