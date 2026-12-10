import { SAKAL_LOCATIONS } from '../catalogue.ts'
import type { CityId } from '../catalogue.ts'
import { PoliteClient } from '../polite.ts'

const READER = 'https://epaper.esakal.com/smartepaper/ui/home.aspx'
const READER_HOST = 'epaper.esakal.com'
/** Sakal's reader shows each page as a JPEG from its own S3 bucket. Only that host is accepted. */
export const IMAGE_HOST = 'epaper-sakal-application.s3.ap-south-1.amazonaws.com'
/**
 * Sakal shows the first three pages of each edition to everyone. From page 4 on,
 * its reader asks for a Sakal+ subscription, so this reader never asks for those
 * pages by any route (checked December 2026).
 */
export const FREE_PAGES = 3

export interface FetchedPage {
  n: number
  mime: string
  bytes: Buffer
}

/** A client set up for Sakal: 3 s between reader pages, no wait between image downloads. */
export function sakalClient(fetchImpl?: typeof fetch, sleep?: (ms: number) => Promise<void>): PoliteClient {
  return new PoliteClient({ fetchImpl, sleep, hostDelays: { [IMAGE_HOST]: 0 } })
}

export function readerUrl(location: string, edition: string, isoDate: string, page: number): string {
  return `${READER}?q=${location}/${edition}/${isoDate}${page > 1 ? `/${page}` : ''}`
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
 * Gets the free pages of one city's edition (Main, Saptarang, a district edition…)
 * for one date, in order, handing each page over as soon as it's downloaded. Each page's own reader view names
 * its image, because Sakal's image names don't follow one pattern (page 3 of Main
 * is …_DA_001_FL.jpg after …_GN_0102_FL.jpg). The reader shows page 1 again for a
 * page past the end, and another date or edition when that one isn't published,
 * so a repeated image or one from another folder ends the edition. Nothing is
 * written anywhere; the caller decides how long to hold the pages.
 */
export async function fetchSakal(
  client: PoliteClient, city: CityId, edition: string, isoDate: string,
  /** Called with each page as soon as it's downloaded, so the reader can show it before the rest arrive. */
  onPage?: (page: FetchedPage) => void,
): Promise<FetchedPage[]> {
  const location = SAKAL_LOCATIONS[city]
  if (!location) return []
  const [y, m, d] = isoDate.split('-')
  const folder = `/${y}/${m}/${d}/${edition}/`
  const seen = new Set<string>()
  const pages: FetchedPage[] = []
  for (let n = 1; n <= FREE_PAGES; n++) {
    const image = findPageImage(await client.getText(readerUrl(location, edition, isoDate, n)))
    if (!image || !image.includes(folder) || seen.has(image)) break
    seen.add(image)
    const res = await client.get(image, READER_HOST, { missingOk: true })
    const mime = res.headers.get('content-type') ?? 'image/jpeg'
    if (!res.ok || !mime.startsWith('image/')) break
    const page = { n, mime, bytes: Buffer.from(await res.arrayBuffer()) }
    pages.push(page)
    onPage?.(page)
  }
  return pages
}
