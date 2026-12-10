import { describe, expect, it } from 'vitest'
import { fetchSakal, findPageCount, findPageImage, nextImageGuess, readerUrl, sakalClient } from './sakal.ts'

const DIR = 'https://epaper-sakal-application.s3.ap-south-1.amazonaws.com/EpaperData/Sakal/Pune/2026/12/10/Main/'
// Sakal's real naming on 2026-12-10, Pune Main: two jacket pages, then a new run.
const img = (n: number) =>
  n <= 2
    ? `${DIR}Sakal_Pune_2026_12_10_Main_GN_01${String(n).padStart(2, '0')}_FL.jpg`
    : `${DIR}Sakal_Pune_2026_12_10_Main_DA_${String(n - 2).padStart(3, '0')}_FL.jpg`
const picker = (count: number) =>
  `<select id="ddlEdition"><option>Main</option><option>Pune-Today</option></select>` +
  `<select id="ddl5"><option value="1">1</option>${Array.from({ length: count - 1 }, (_, i) => `<option value="${i + 2}">${i + 2}</option>`).join('')}</select>`
const readerPage = (n: number, count: number | null = 8) =>
  `<html>${count === null ? '' : picker(count)}<img alt="E-Paper Page" src="${img(n)}"></html>`
const noRules = () => new Response('', { status: 302, headers: { location: '/' } })
const jpeg = (n: number) => () => new Response(new Uint8Array([n]), { headers: { 'content-type': 'image/jpeg' } })

function fakeFetch(routes: Record<string, () => Response>) {
  const calls: string[] = []
  const impl = (async (input: string | URL | Request) => {
    const url = String(input)
    calls.push(url)
    const route = routes[url]
    // S3 answers 403 for an object that isn't there.
    return route ? route() : new Response('<Error>AccessDenied</Error>', { status: 403 })
  }) as typeof fetch
  return { impl, calls }
}
const client = (impl: typeof fetch) => sakalClient(impl, async () => {})

/** A whole edition of `count` pages, with every reader view and image. */
function edition(count: number, withPicker = true) {
  const routes: Record<string, () => Response> = { 'https://epaper.esakal.com/robots.txt': noRules }
  for (let n = 1; n <= count; n++) {
    routes[readerUrl('Pune', '2026-12-10', n)] = () => new Response(readerPage(n, withPicker ? count : null))
    routes[img(n)] = jpeg(n)
  }
  // Past the last page the reader shows page 1 again.
  routes[readerUrl('Pune', '2026-12-10', count + 1)] = () => new Response(readerPage(1, withPicker ? count : null))
  return routes
}

describe('Sakal reader parsing', () => {
  it('builds reader URLs like the site does', () => {
    expect(readerUrl('Pune', '2026-12-10', 1)).toBe('https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Pune/Main/2026-12-10')
    expect(readerUrl('Pune', '2026-12-10', 2)).toBe('https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Pune/Main/2026-12-10/2')
  })
  it('finds the full-page image and ignores other hosts', () => {
    expect(findPageImage(readerPage(3))).toBe(img(3))
    expect(findPageImage('<img src="https://evil.example/EpaperData/x_FL.jpg">')).toBeNull()
  })
  it('finds the page picker by its options, whatever its id', () => {
    expect(findPageCount(readerPage(1, 8))).toBe(8)
    expect(findPageCount('<select><option>Main</option></select>')).toBeNull()
  })
  it('guesses the next page within a run of names', () => {
    expect(nextImageGuess(img(1))).toBe(img(2))
    expect(nextImageGuess(img(3))).toBe(img(4))
    expect(nextImageGuess(img(2))).not.toBe(img(3))
  })
})

describe('fetchSakal', () => {
  it('gets every page, across a change in how pages are named', async () => {
    const { impl, calls } = fakeFetch(edition(8))
    const pages = await fetchSakal(client(impl), 'pune', '2026-12-10')
    expect(pages.map((p) => p.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(pages.map((p) => p.bytes[0])).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    // Reader views only for page 1 and where the naming changes.
    expect(calls.filter((c) => c.includes('home.aspx'))).toEqual([readerUrl('Pune', '2026-12-10', 1), readerUrl('Pune', '2026-12-10', 3)])
  })

  it('finds the end without a page picker', async () => {
    const { impl } = fakeFetch(edition(6, false))
    const pages = await fetchSakal(client(impl), 'pune', '2026-12-10')
    expect(pages.map((p) => p.n)).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('gives nothing when the reader shows another date', async () => {
    const { impl } = fakeFetch({
      'https://epaper.esakal.com/robots.txt': noRules,
      [readerUrl('Pune', '2026-12-11', 1)]: () => new Response(readerPage(1)),
    })
    expect(await fetchSakal(client(impl), 'pune', '2026-12-11')).toEqual([])
  })

  it('stops when the site answers 403', async () => {
    const { impl } = fakeFetch({
      'https://epaper.esakal.com/robots.txt': () => new Response('User-agent: *\nDisallow:', { headers: { 'content-type': 'text/plain' } }),
      [readerUrl('Pune', '2026-12-10', 1)]: () => new Response('no', { status: 403 }),
    })
    await expect(fetchSakal(client(impl), 'pune', '2026-12-10')).rejects.toThrow(/403/)
  })

  it('skips the site when robots.txt disallows the reader', async () => {
    const { impl, calls } = fakeFetch({
      'https://epaper.esakal.com/robots.txt': () => new Response('User-agent: *\nDisallow: /smartepaper/', { headers: { 'content-type': 'text/plain' } }),
    })
    await expect(fetchSakal(client(impl), 'pune', '2026-12-10')).rejects.toThrow(/robots/)
    expect(calls).toEqual(['https://epaper.esakal.com/robots.txt'])
  })

  it('fetches nothing when the site can’t be reached', async () => {
    const impl = (async () => { throw new TypeError('fetch failed') }) as typeof fetch
    await expect(fetchSakal(client(impl), 'pune', '2026-12-10')).rejects.toThrow(/couldn't be reached/)
  })
})
