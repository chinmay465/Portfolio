// Redirects: the caller's credentials go only to the origin they were sent to.
// Real sockets: a site that redirects, a second port and a second host name that
// record what they receive, and a CONNECT proxy playing the role of a free proxy.
import http from 'node:http'
import net from 'node:net'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { headersAfterRedirect, proxiedFetch } from './fetcher.ts'
import { ProxyPool } from './pool.ts'

const open = { allowHttp: true, allowPrivate: true }
const port = (s: net.Server) => (s.address() as AddressInfo).port
const listen = (s: net.Server) => new Promise<void>((r) => s.listen(0, '127.0.0.1', () => r()))

const CREDENTIALS = {
  Authorization: 'Bearer user-secret',
  Cookie: 'sid=abc',
  'Proxy-Authorization': 'Basic c2VjcmV0',
  'X-Trace': 'keep-me',
}

// What each request to a landing path looked like when it arrived.
let landed: Record<string, http.IncomingHttpHeaders>
let site: http.Server
let other: http.Server
let proxy: http.Server
let sitePort: number
let otherPort: number
let proxyPort: number

beforeAll(async () => {
  landed = {}
  const handler = (req: http.IncomingMessage, res: http.ServerResponse) => {
    const url = new URL(req.url ?? '/', 'http://x')
    const goto = (to: string) => {
      res.writeHead(302, { Location: to })
      res.end()
    }
    if (url.pathname === '/cross-host') return goto(`http://localhost:${sitePort}/landed/cross-host`)
    if (url.pathname === '/cross-port') return goto(`http://127.0.0.1:${otherPort}/landed/cross-port`)
    if (url.pathname === '/same-origin') return goto('/landed/same-origin')
    if (url.pathname === '/away') return goto(`http://localhost:${sitePort}/back`)
    if (url.pathname === '/back') return goto(`http://127.0.0.1:${sitePort}/landed/back`)
    if (url.pathname.startsWith('/landed/')) {
      landed[url.pathname.slice('/landed/'.length)] = req.headers
      res.writeHead(200, { 'Content-Type': 'text/plain' })
      return res.end('landed')
    }
    res.writeHead(404)
    res.end()
  }
  site = http.createServer(handler)
  other = http.createServer(handler)
  proxy = http.createServer()
  proxy.on('connect', (req: http.IncomingMessage, sock: net.Socket, head: Buffer) => {
    const [h, p] = (req.url ?? '').split(':')
    const up = net.connect(Number(p), h, () => {
      sock.write('HTTP/1.1 200 Connection Established\r\n\r\n')
      if (head.length) up.write(head)
      up.pipe(sock)
      sock.pipe(up)
    })
    up.on('error', () => sock.destroy())
    sock.on('error', () => up.destroy())
  })
  await Promise.all([listen(site), listen(other), listen(proxy)])
  sitePort = port(site)
  otherPort = port(other)
  proxyPort = port(proxy)
})

afterAll(() => {
  site.close()
  other.close()
  proxy.close()
})

function makePool() {
  const pool = new ProxyPool({
    sources: [{ name: 'test', url: 'https://unused.test' }],
    judgeUrl: 'http://127.0.0.1:1/',
    directIp: null,
    checkTimeoutMs: 1000,
    refreshMs: 0,
    minAlive: 0,
    loadList: async () => [],
  })
  pool.seed([{ host: '127.0.0.1', port: proxyPort }])
  return pool
}

describe('redirects and credentials', () => {
  it('drops Authorization, Cookie and Proxy-* on a cross-host redirect', async () => {
    const r = await proxiedFetch(makePool(), `http://127.0.0.1:${sitePort}/cross-host`, { guard: open, headers: CREDENTIALS, timeoutMs: 3000 })
    expect(r.status).toBe(200)
    expect(r.finalUrl).toBe(`http://localhost:${sitePort}/landed/cross-host`)
    const got = landed['cross-host']
    expect(got.authorization).toBeUndefined()
    expect(got.cookie).toBeUndefined()
    expect(got['proxy-authorization']).toBeUndefined()
    expect(got['x-trace']).toBe('keep-me')
  })

  it('drops them on a cross-port redirect to the same host', async () => {
    const r = await proxiedFetch(makePool(), `http://127.0.0.1:${sitePort}/cross-port`, { guard: open, headers: CREDENTIALS, timeoutMs: 3000 })
    expect(r.status).toBe(200)
    const got = landed['cross-port']
    expect(got.authorization).toBeUndefined()
    expect(got.cookie).toBeUndefined()
  })

  it('keeps Authorization and Cookie on a same-origin redirect', async () => {
    const r = await proxiedFetch(makePool(), `http://127.0.0.1:${sitePort}/same-origin`, { guard: open, headers: CREDENTIALS, timeoutMs: 3000 })
    expect(r.status).toBe(200)
    const got = landed['same-origin']
    expect(got.authorization).toBe('Bearer user-secret')
    expect(got.cookie).toBe('sid=abc')
  })

  it('does not restore credentials when a redirect comes back to the first origin', async () => {
    const r = await proxiedFetch(makePool(), `http://127.0.0.1:${sitePort}/away`, { guard: open, headers: CREDENTIALS, timeoutMs: 3000 })
    expect(r.status).toBe(200)
    expect(r.finalUrl).toBe(`http://127.0.0.1:${sitePort}/landed/back`)
    expect(landed.back.authorization).toBeUndefined()
    expect(landed.back.cookie).toBeUndefined()
  })
})

describe('headersAfterRedirect', () => {
  const h = { Authorization: 'Bearer t', cookie: 'a=b', 'PROXY-Authorization': 'x', Accept: 'text/html' }

  it('keeps the headers when the origin is unchanged', () => {
    expect(headersAfterRedirect(h, new URL('https://a.test/x'), new URL('https://a.test/y'))).toEqual(h)
    expect(headersAfterRedirect(h, new URL('https://a.test/'), new URL('https://a.test:443/z'))).toEqual(h)
  })

  it('drops credential headers when the scheme, host or port changes, keeping other headers', async () => {
    const kept = { Accept: 'text/html' }
    expect(headersAfterRedirect(h, new URL('https://a.test/'), new URL('http://a.test/'))).toEqual(kept)
    expect(headersAfterRedirect(h, new URL('https://a.test/'), new URL('https://b.test/'))).toEqual(kept)
    expect(headersAfterRedirect(h, new URL('https://a.test/'), new URL('https://a.test:8443/'))).toEqual(kept)
  })

  it('does not mutate the caller headers', () => {
    const copy = { ...h }
    headersAfterRedirect(h, new URL('https://a.test/'), new URL('https://b.test/'))
    expect(h).toEqual(copy)
  })
})
