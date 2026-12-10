import { describe, expect, it } from 'vitest'
import { PoliteClient } from '../polite.ts'
import { fetchSakal, findPageCount, findPageImage, readerUrl } from './sakal.ts'

const img = (n: number) =>
  `https://epaper-sakal-application.s3.ap-south-1.amazonaws.com/EpaperData/Sakal/Pune/2026/12/10/Main/Sakal_Pune_2026_12_10_Main_GN_01${String(n).padStart(2, '0')}_FL.jpg`
const page = (n: number | null, options = 3) =>
  `<html><select id="ddlPage">${'<option>x</option>'.repeat(options)}</select>${n ? `<img alt="E-Paper Page" src="${img(n)}">` : ''}</html>`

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
})

function fakeFetch(routes: Record<string, () => Response>) {
  const calls: string[] = []
  const impl = (async (input: string | URL | Request) => {
    const url = String(input)
    calls.push(url)
    const route = routes[url]
    return route ? route() : new Response('not found', { status: 404 })
  }) as typeof fetch
  return { impl, calls }
}

describe('fetchSakal', () => {
  it('saves each page once, politely, and stops at the page count', async () => {
    const routes: Record<string, () => Response> = {
      'https://epaper.esakal.com/robots.txt': () => new Response('', { status: 302, headers: { location: '/' } }),
    }
    for (let n = 1; n <= 3; n++) {
      routes[readerUrl('Pune', '2026-12-10', n)] = () => new Response(page(n))
      routes[img(n)] = () => new Response(new Uint8Array([n]), { headers: { 'content-type': 'image/jpeg' } })
    }
    const { impl, calls } = fakeFetch(routes)
    const client = new PoliteClient({ fetchImpl: impl, sleep: async () => {} })
    const pages = await fetchSakal(client, 'pune', '2026-12-10')
    expect(pages.map((p) => p.n)).toEqual([1, 2, 3])
    expect(calls.filter((c) => c.includes('robots.txt'))).toHaveLength(1)
    expect(calls).not.toContain(readerUrl('Pune', '2026-12-10', 4))
  })

  it('stops for good when the site answers 403', async () => {
    const { impl } = fakeFetch({
      'https://epaper.esakal.com/robots.txt': () => new Response('User-agent: *\nDisallow:', { headers: { 'content-type': 'text/plain' } }),
      [readerUrl('Pune', '2026-12-10', 1)]: () => new Response('no', { status: 403 }),
    })
    const client = new PoliteClient({ fetchImpl: impl, sleep: async () => {} })
    await expect(fetchSakal(client, 'pune', '2026-12-10')).rejects.toThrow(/403/)
    await expect(fetchSakal(client, 'mumbai', '2026-12-10')).rejects.toThrow(/403/)
  })

  it('skips the site when robots.txt disallows the reader', async () => {
    const { impl, calls } = fakeFetch({
      'https://epaper.esakal.com/robots.txt': () => new Response('User-agent: *\nDisallow: /smartepaper/', { headers: { 'content-type': 'text/plain' } }),
    })
    const client = new PoliteClient({ fetchImpl: impl, sleep: async () => {} })
    await expect(fetchSakal(client, 'pune', '2026-12-10')).rejects.toThrow(/robots/)
    expect(calls).toEqual(['https://epaper.esakal.com/robots.txt'])
  })
})
