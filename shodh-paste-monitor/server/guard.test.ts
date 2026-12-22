import http from 'node:http'
import type { AddressInfo } from 'node:net'
import zlib from 'node:zlib'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDirectFetch, isBlockedAddress } from './net.ts'
import { createHtmlArchiveProvider, FETCHED_MEMORY, MAX_ITEMS_PER_POLL_VIA_SETU } from './providers/htmlArchive.ts'
import type { Fetcher } from './net.ts'

// net.test.ts covers the common ranges; these are the IPv6 spellings of IPv4.
describe('isBlockedAddress, IPv6 spellings of IPv4', () => {
  it.each([
    // IPv4-compatible, 6to4, Teredo, local-use NAT64.
    '::127.0.0.1', '::a9fe:a9fe', '2002:a9fe:a9fe::', '2002:7f00:1::', '2001:0:4136:e378::1', '64:ff9b:1::a00:1',
  ])('blocks %s', (ip) => {
    expect(isBlockedAddress(ip)).toBe(true)
  })
  it('still allows ordinary global IPv6', () => {
    expect(isBlockedAddress('2a00:1450:4001:80b::200e')).toBe(false)
  })
})

describe('createDirectFetch', () => {
  let server: http.Server
  let port: number
  beforeAll(async () => {
    server = http.createServer((req, res) => {
      if (req.url === '/to-loopback-v6') {
        res.writeHead(302, { Location: `http://[::1]:${port}/page` })
        return res.end()
      }
      if (req.url === '/hop') {
        res.writeHead(301, { Location: '/page' })
        return res.end()
      }
      if (req.url === '/big') {
        res.writeHead(200)
        return res.end('x'.repeat(5000))
      }
      const encoded = { '/gzip': ['gzip', zlib.gzipSync], '/deflate': ['deflate', zlib.deflateSync], '/br': ['br', zlib.brotliCompressSync] } as const
      if (req.url && req.url in encoded) {
        const [name, encode] = encoded[req.url as keyof typeof encoded]
        res.writeHead(200, { 'Content-Encoding': name })
        return res.end(encode(Buffer.from(`<p>${name} ${req.headers['accept-encoding']}</p>`)))
      }
      if (req.url === '/gzip-bomb') {
        res.writeHead(200, { 'Content-Encoding': 'gzip' })
        return res.end(zlib.gzipSync(Buffer.alloc(100_000, 'x')))
      }
      if (req.url === '/zstd') {
        res.writeHead(200, { 'Content-Encoding': 'zstd' })
        return res.end('????')
      }
      res.writeHead(200, { 'Content-Type': 'text/html' })
      res.end(`<p>hello ${req.headers['user-agent']}</p>`)
    })
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
    port = (server.address() as AddressInfo).port
  })
  afterAll(() => server.close())

  // Only this test server's address counts as reachable. (net.test.ts covers the
  // default guard; these cover what the fetcher adds on top of it.)
  const allButTestServer = (ip: string) => ip !== '127.0.0.1'

  it('sends the request headers along every redirect hop', async () => {
    const get = createDirectFetch({ isBlocked: allButTestServer })
    const r = await get(`http://127.0.0.1:${port}/hop`, { headers: { 'User-Agent': 'shodh-test' } })
    expect(r).toEqual({ ok: true, status: 200, text: '<p>hello shodh-test</p>', via: null })
  })

  it('checks every redirect hop', async () => {
    const get = createDirectFetch({ isBlocked: allButTestServer })
    await expect(get(`http://127.0.0.1:${port}/to-loopback-v6`)).rejects.toThrow(/\[::1\]:\d+ is a private, loopback or link-local address/)
  })

  it('caps the page size', async () => {
    const get = createDirectFetch({ isBlocked: allButTestServer, maxBytes: 1024 })
    await expect(get(`http://127.0.0.1:${port}/big`)).rejects.toThrow(/larger than 1 KB/)
  })

  it.each(['gzip', 'deflate', 'br'])('decodes a %s body', async (name) => {
    const get = createDirectFetch({ isBlocked: allButTestServer })
    const r = await get(`http://127.0.0.1:${port}/${name}`)
    expect(r.text).toBe(`<p>${name} gzip, deflate, br</p>`)
  })

  it('caps the decoded size, not the compressed one', async () => {
    const get = createDirectFetch({ isBlocked: allButTestServer, maxBytes: 10_000 })
    await expect(get(`http://127.0.0.1:${port}/gzip-bomb`)).rejects.toThrow(/larger than 10 KB/)
  })

  it('refuses an encoding it cannot decode', async () => {
    const get = createDirectFetch({ isBlocked: allButTestServer })
    await expect(get(`http://127.0.0.1:${port}/zstd`)).rejects.toThrow(/unsupported content-encoding "zstd"/)
  })
})

describe('custom HTML source', () => {
  const base = { name: 'site', archiveUrl: 'https://paste.test/recent', linkSelector: 'a.item' }

  it('rejects missing fields, bad URLs and invalid selectors up front', () => {
    expect(() => createHtmlArchiveProvider({ ...base, name: '' })).toThrow(/name is required/)
    expect(() => createHtmlArchiveProvider({ ...base, archiveUrl: 'ftp://paste.test/' })).toThrow(/http:\/\/ or https:\/\//)
    expect(() => createHtmlArchiveProvider({ ...base, linkSelector: 'a[' })).toThrow(/not a valid CSS selector/)
    expect(() => createHtmlArchiveProvider(undefined as never)).toThrow(/name is required/)
  })

  it('follows only web links from the archive page, up to the per-poll cap', async () => {
    const requested: string[] = []
    const fake: Fetcher = async (url) => {
      requested.push(url)
      if (url === base.archiveUrl) {
        return {
          ok: true,
          status: 200,
          via: null,
          text: `<a class="item" href="/p/1">1</a><a class="item" href="javascript:alert(1)">x</a>
                 <a class="item" href="data:text/html,acme">y</a><a class="item" href="/p/2?view=raw">2</a>
                 <a class="item" href="/p/3">3</a>`,
        }
      }
      return { ok: true, status: 200, via: null, text: `<pre>acme ${url}</pre>` }
    }
    const provider = createHtmlArchiveProvider({ ...base, contentSelector: 'pre', maxItemsPerPoll: 2 }, fake)
    const pastes = await provider.fetchRecent()
    expect(requested).toEqual([base.archiveUrl, 'https://paste.test/p/1', 'https://paste.test/p/2?view=raw'])
    expect(pastes.map((p) => [p.title, p.content])).toEqual([
      ['1', 'acme https://paste.test/p/1'],
      ['2?view=raw', 'acme https://paste.test/p/2?view=raw'],
    ])
  })

  /** An archive listing `/p/1` … `/p/n`, and item pages that echo their URL. */
  function siteWith(listed: () => number, requested: string[]): Fetcher {
    return async (url) => {
      requested.push(url)
      if (url === base.archiveUrl) {
        const links = Array.from({ length: listed() }, (_, i) => `<a class="item" href="/p/${i + 1}">${i + 1}</a>`)
        return { ok: true, status: 200, via: null, text: links.join('') }
      }
      return { ok: true, status: 200, via: null, text: `<pre>acme ${url}</pre>` }
    }
  }

  it('downloads each item page once, picking up new links on later polls', async () => {
    let listed = 3
    const requested: string[] = []
    const provider = createHtmlArchiveProvider({ ...base, contentSelector: 'pre', maxItemsPerPoll: 2 }, siteWith(() => listed, requested))

    expect((await provider.fetchRecent()).map((p) => p.title)).toEqual(['1', '2'])
    expect((await provider.fetchRecent()).map((p) => p.title)).toEqual(['3'])
    expect(await provider.fetchRecent()).toEqual([])
    listed = 4
    expect((await provider.fetchRecent()).map((p) => p.title)).toEqual(['4'])

    const items = requested.filter((u) => u !== base.archiveUrl)
    expect(items).toEqual(['/p/1', '/p/2', '/p/3', '/p/4'].map((p) => `https://paste.test${p}`))
  })

  it('makes a single request when polling an unchanged archive again', async () => {
    const requested: string[] = []
    const provider = createHtmlArchiveProvider(base, siteWith(() => 3, requested))
    expect(await provider.fetchRecent()).toHaveLength(3)
    expect(requested).toHaveLength(4)

    requested.length = 0
    expect(await provider.fetchRecent()).toEqual([])
    expect(requested).toEqual([base.archiveUrl])
  })

  it('tries an item again after a network failure, but not after an error page', async () => {
    const calls = new Map<string, number>()
    const fake: Fetcher = async (url) => {
      calls.set(url, (calls.get(url) ?? 0) + 1)
      if (url === base.archiveUrl) {
        return { ok: true, status: 200, via: null, text: '<a class="item" href="/flaky">f</a><a class="item" href="/gone">g</a>' }
      }
      if (url.endsWith('/gone')) return { ok: false, status: 404, via: null, text: '' }
      if (calls.get(url) === 1) throw new Error('socket hang up')
      return { ok: true, status: 200, via: null, text: 'acme' }
    }
    const provider = createHtmlArchiveProvider(base, fake)
    expect(await provider.fetchRecent()).toEqual([])
    expect((await provider.fetchRecent()).map((p) => p.title)).toEqual(['flaky'])
    await provider.fetchRecent()
    expect(calls.get('https://paste.test/flaky')).toBe(2)
    expect(calls.get('https://paste.test/gone')).toBe(1)
  })

  it('reads fewer items per poll through Setu', async () => {
    const provider = createHtmlArchiveProvider({ ...base, viaSetu: true, maxItemsPerPoll: 50 }, siteWith(() => 30, []))
    expect(MAX_ITEMS_PER_POLL_VIA_SETU).toBe(10)
    expect(await provider.fetchRecent()).toHaveLength(10)
  })

  it('forgets the oldest item URLs past its memory cap', async () => {
    // The archive scrolls: each poll lists the next 50 items, then it lists /p/1 and the newest again.
    let first = 1
    let count = 50
    const fake: Fetcher = async (url) => {
      if (url === base.archiveUrl) {
        const links = Array.from({ length: count }, (_, i) => `<a class="item" href="/p/${first + i}">x</a>`)
        return { ok: true, status: 200, via: null, text: links.join('') }
      }
      return { ok: true, status: 200, via: null, text: 'acme' }
    }
    const provider = createHtmlArchiveProvider({ ...base, maxItemsPerPoll: 50 }, fake)
    const polls = Math.ceil((FETCHED_MEMORY + 50) / 50)
    for (let i = 0; i < polls; i++, first += 50) expect(await provider.fetchRecent()).toHaveLength(50)

    const newest = first - 1
    first = newest
    count = 1
    expect(await provider.fetchRecent()).toEqual([]) // still remembered
    first = 1
    expect((await provider.fetchRecent()).map((p) => p.title)).toEqual(['1']) // forgotten, read again
  })
})
