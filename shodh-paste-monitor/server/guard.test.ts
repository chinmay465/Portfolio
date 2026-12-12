import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDirectFetch } from './net.ts'
import { createHtmlArchiveProvider } from './providers/htmlArchive.ts'
import type { Fetcher } from './net.ts'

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
})
