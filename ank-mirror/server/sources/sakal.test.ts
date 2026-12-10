import { describe, expect, it } from 'vitest'
import { fetchSakal, findPageCount, findPageImage, pageImageFrom, readerUrl, sakalClient } from './sakal.ts'

const img = (n: number) =>
  `https://epaper-sakal-application.s3.ap-south-1.amazonaws.com/EpaperData/Sakal/Pune/2026/12/10/Main/Sakal_Pune_2026_12_10_Main_GN_01${String(n).padStart(2, '0')}_FL.jpg`
const page = (n: number | null, options: number | null = 3) =>
  `<html>${options === null ? '' : `<select id="ddlPage">${'<option>x</option>'.repeat(options)}</select>`}${n ? `<img alt="E-Paper Page" src="${img(n)}">` : ''}</html>`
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

describe('Sakal reader parsing', () => {
  it('builds reader URLs like the site does', () => {
    expect(readerUrl('Pune', '2026-12-10', 1)).toBe('https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Pune/Main/2026-12-10')
    expect(readerUrl('Pune', '2026-12-10', 2)).toBe('https://epaper.esakal.com/smartepaper/ui/home.aspx?q=Pune/Main/2026-12-10/2')
  })
  it('finds the full-page image and ignores other hosts', () => {
    expect(findPageImage(page(2))).toBe(img(2))
    expect(findPageImage('<img src="https://evil.example/EpaperData/x_FL.jpg">')).toBeNull()
  })
  it('reads the page count from the picker', () => expect(findPageCount(page(1, 8))).toBe(8))
  it('works out later pages from page 1', () => {
    expect(pageImageFrom(img(1), 12)).toBe(img(12))
    expect(pageImageFrom('https://x/a_FL.jpg', 2)).toBeNull()
  })
})

describe('fetchSakal', () => {
  it('opens the reader once and downloads every page of the edition', async () => {
    const routes: Record<string, () => Response> = {
      'https://epaper.esakal.com/robots.txt': noRules,
      [readerUrl('Pune', '2026-12-10', 1)]: () => new Response(page(1, 3)),
    }
    for (let n = 1; n <= 3; n++) routes[img(n)] = jpeg(n)
    const { impl, calls } = fakeFetch(routes)
    const pages = await fetchSakal(client(impl), 'pune', '2026-12-10')
    expect(pages.map((p) => p.n)).toEqual([1, 2, 3])
    expect(pages.map((p) => p.bytes[0])).toEqual([1, 2, 3])
    expect(calls.filter((c) => c.includes('home.aspx'))).toHaveLength(1)
    expect(calls.filter((c) => c.includes('robots.txt'))).toHaveLength(1)
  })

  it('opens a page’s reader view when its image isn’t where the pattern says', async () => {
    const odd = img(1).replace('GN_0101', 'GN_0201')
    const routes: Record<string, () => Response> = {
      'https://epaper.esakal.com/robots.txt': noRules,
      [readerUrl('Pune', '2026-12-10', 1)]: () => new Response(page(1, 2)),
      [readerUrl('Pune', '2026-12-10', 2)]: () => new Response(`<img src="${odd}">`),
      [img(1)]: jpeg(1),
      [odd]: jpeg(9),
    }
    const pages = await fetchSakal(client(fakeFetch(routes).impl), 'pune', '2026-12-10')
    expect(pages.map((p) => p.bytes[0])).toEqual([1, 9])
  })

  it('follows the pattern to the last page when the count isn’t shown', async () => {
    const routes: Record<string, () => Response> = {
      'https://epaper.esakal.com/robots.txt': noRules,
      [readerUrl('Pune', '2026-12-10', 1)]: () => new Response(page(1, null)),
    }
    for (let n = 1; n <= 5; n++) routes[img(n)] = jpeg(n)
    const { impl, calls } = fakeFetch(routes)
    const pages = await fetchSakal(client(impl), 'pune', '2026-12-10')
    expect(pages).toHaveLength(5)
    expect(calls).toContain(img(6))
    expect(calls).not.toContain(img(7))
  })

  it('gives nothing when the reader shows another date', async () => {
    const { impl } = fakeFetch({
      'https://epaper.esakal.com/robots.txt': noRules,
      [readerUrl('Pune', '2026-12-11', 1)]: () => new Response(page(1)),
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
