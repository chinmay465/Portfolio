import { SAKAL_LOCATIONS } from '../catalogue.ts'
import type { CityId } from '../catalogue.ts'
import type { PoliteClient } from '../polite.ts'

const READER = 'https://epaper.esakal.com/smartepaper/ui/home.aspx'
/** Sakal's reader shows each page as a JPEG from its own S3 bucket. Only that host is accepted. */
const IMAGE_HOST = 'epaper-sakal-application.s3.ap-south-1.amazonaws.com'
const MAX_PAGES = 40

export interface FetchedPage {
  n: number
  mime: string
  bytes: Buffer
  sourceUrl: string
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
 * Saves one city's Main edition for one date: opens each reader page the way a
 * reader would, takes the page image it shows, and stops at the first page that
 * has none or repeats the previous one.
 */
export async function fetchSakal(client: PoliteClient, city: CityId, isoDate: string): Promise<FetchedPage[]> {
  const location = SAKAL_LOCATIONS[city]
  if (!location) return []
  const pages: FetchedPage[] = []
  let total: number | null = null
  let previous: string | null = null
  for (let n = 1; n <= (total ?? MAX_PAGES); n++) {
    const html = await client.getText(readerUrl(location, isoDate, n))
    if (n === 1) total = findPageCount(html)
    const image = findPageImage(html)
    if (!image || image === previous) break
    // The edition for that date must be the one the page shows.
    const [y, m, d] = isoDate.split('-')
    if (!image.includes(`/${y}/${m}/${d}/`)) break
    previous = image
    const res = await client.get(image, 'epaper.esakal.com')
    if (!res.ok) break
    const mime = res.headers.get('content-type') ?? 'image/jpeg'
    if (!mime.startsWith('image/')) break
    pages.push({ n, mime, bytes: Buffer.from(await res.arrayBuffer()), sourceUrl: image })
  }
  return pages
}
