import { describe, expect, it } from 'vitest'
import { FREE_PAGES, fetchSakal, findPageImage, readerUrl, sakalClient } from './sakal.ts'

const S3 = 'https://epaper-sakal-application.s3.ap-south-1.amazonaws.com/EpaperData/Sakal/Pune'
// Sakal's real names for Pune Main on 10 Dec 2026: pages 1-2 are GN_0101/0102, page 3 is DA_001.
const NAMES = ['GN_0101', 'GN_0102', 'DA_001', 'DA_002']
const imageName = (n: number) => NAMES[n - 1] ?? `PAGE_${String(n).padStart(3, '0')}`
const img = (n: number, edition = 'Main', date = '2026/12/10') =>
  `${S3}/${date}/${edition}/Sakal_Pune_${date.replace(/\//g, '_')}_${edition}_${imageName(n)}_FL.jpg`
const view = (url: string | null) => `<html>${url ? `<img alt="E-Paper Page" src="${url}">` : ''}</html>`
const noRules = () => new Response('', { status: 302, headers: { location: '/' } })
const jpeg = (n: number) => () => new Response(new Uint8Array([n]), { headers: { 'content-type': 'image/jpeg' } })

function fakeFetch(routes: Record<string, () => Response>, missing = 403) {
  const calls: string[] = []
  const impl = (async (input: string | URL | Request) => {
    const url = String(input)
    calls.push(url)
    const route = routes[url]
    return route ? route() : new Response('<Error>AccessDenied</Error>', { status: missing })
  }) as typeof fetch
  return { impl, calls }
}
const client = (impl: typeof fetch) => sakalClient(impl, async () => {})

/** A Sakal edition whose reader view n shows image n, and image 1 for pages past the end. */
function edition(pages: number, editionId = 'Main', date = '2026-12-10') {
  const folder = date.replace(/-/g, '/')
  const routes: Record<string, () => Response> = { 'https://epaper.esakal.com/robots.txt': noRules }
  for (let n = 1; n <= FREE_PAGES; n++) {
    const shown = n <= pages ? n : 1
    routes[readerUrl('Pune', editionId, date, n)] = () => new Response(view(img(shown, editionId, folder)))
    routes[img(n, editionId, folder)] = jpeg(n)
  }
  return routes
}

describe('Sakal reader parsing', () => {
  it('builds reader URLs like the site does', () => {
    expect(readerUrl('Pune', 'Main', '2026-12-10', 1)).toBe('https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Pune/Main/2026-12-10')
    expect(readerUrl('Pune', 'Saptarang', '2026-12-06', 2)).toBe('https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Pune/Saptarang/2026-12-06/2')
  })
  it('finds the full-page image and ignores other hosts', () => {
    expect(findPageImage(view(img(3)))).toBe(img(3))
    expect(findPageImage('<img src="https://evil.example/EpaperData/x_FL.jpg">')).toBeNull()
  })
})

describe('fetchSakal', () => {
  it('gets the free pages even when their image names change (page 3 was the bug)', async () => {
    const { impl, calls } = fakeFetch(edition(8))
    const pages = await fetchSakal(client(impl), 'pune', 'Main', '2026-12-10')
    expect(FREE_PAGES).toBe(50)
    expect(pages.map((p) => p.bytes[0])).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(calls.filter((c) => c.includes('robots.txt'))).toHaveLength(1)
  })

  it('never asks for a page past the fetch limit, by reader or image', async () => {
    const { impl, calls } = fakeFetch(edition(50))
    await fetchSakal(client(impl), 'pune', 'Main', '2026-12-10')
    expect(calls).not.toContain(readerUrl('Pune', 'Main', '2026-12-10', 51))
    expect(calls).not.toContain(img(51))
  })

  it('reads supplements and district editions from their own folder', async () => {
    const { impl } = fakeFetch(edition(8, 'Saptarang', '2026-12-06'))
    const pages = await fetchSakal(client(impl), 'pune', 'Saptarang', '2026-12-06')
    expect(pages).toHaveLength(8)
  })

  it('stops when the reader shows page 1 again (a short edition)', async () => {
    const { impl } = fakeFetch(edition(2, 'District-Today'))
    const pages = await fetchSakal(client(impl), 'pune', 'District-Today', '2026-12-10')
    expect(pages.map((p) => p.n)).toEqual([1, 2])
  })

  it('gives nothing when the reader shows another date or edition', async () => {
    const shownInstead = edition(8)
    const { impl } = fakeFetch({
      ...shownInstead,
      [readerUrl('Pune', 'Main', '2026-12-11', 1)]: () => new Response(view(img(1))),
      [readerUrl('Pune', 'Saptarang', '2026-12-10', 1)]: () => new Response(view(img(1))),
    })
    expect(await fetchSakal(client(impl), 'pune', 'Main', '2026-12-11')).toEqual([])
    expect(await fetchSakal(client(impl), 'pune', 'Saptarang', '2026-12-10')).toEqual([])
  })

  it('stops when the site answers 403', async () => {
    const { impl } = fakeFetch({
      'https://epaper.esakal.com/robots.txt': () => new Response('User-agent: *\nDisallow:', { headers: { 'content-type': 'text/plain' } }),
      [readerUrl('Pune', 'Main', '2026-12-10', 1)]: () => new Response('no', { status: 403 }),
    })
    await expect(fetchSakal(client(impl), 'pune', 'Main', '2026-12-10')).rejects.toThrow(/403/)
  })

  it('skips the site when robots.txt disallows the reader', async () => {
    const { impl, calls } = fakeFetch({
      'https://epaper.esakal.com/robots.txt': () => new Response('User-agent: *\nDisallow: /smartepaper/', { headers: { 'content-type': 'text/plain' } }),
    })
    await expect(fetchSakal(client(impl), 'pune', 'Main', '2026-12-10')).rejects.toThrow(/robots/)
    expect(calls).toEqual(['https://epaper.esakal.com/robots.txt'])
  })

  it('fetches nothing when the site can’t be reached', async () => {
    const impl = (async () => { throw new TypeError('fetch failed') }) as typeof fetch
    await expect(fetchSakal(client(impl), 'pune', 'Main', '2026-12-10')).rejects.toThrow(/couldn't be reached/)
  })
})
