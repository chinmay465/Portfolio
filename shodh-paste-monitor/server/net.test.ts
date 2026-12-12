import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { BlockedUrlError, assertPublicUrl, createDirectFetch, createSetuFetch, isBlockedAddress } from './net.ts'

// Pretend every test hostname resolves to a public address.
const publicDns = { resolve: async () => ['93.184.216.34'] }

// A stand-in for Setu's /api/fetch.
let server: http.Server
let base: string
let lastBody: Record<string, unknown> = {}
let lastAuth = ''

beforeAll(async () => {
  server = http.createServer((req, res) => {
    let raw = ''
    req.on('data', (c) => (raw += c))
    req.on('end', () => {
      lastBody = JSON.parse(raw) as Record<string, unknown>
      lastAuth = req.headers.authorization ?? ''
      if (lastBody.url === 'https://down.test/') {
        res.writeHead(503, { 'Content-Type': 'application/json' })
        return res.end('{"error":"No working proxies in the pool."}')
      }
      res.writeHead(404, { 'Content-Type': 'text/html', 'X-Setu-Proxy': '1.2.3.4:8080' })
      res.end('<p>not here</p>')
    })
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
})
afterAll(() => server.close())

describe('createSetuFetch', () => {
  it('passes the target status/body through and sends the token', async () => {
    const get = createSetuFetch({ SETU_URL: base, SETU_TOKEN: 'tok' }, publicDns)
    const r = await get('https://site.test/x', { headers: { 'User-Agent': 'shodh' } })
    expect(r).toEqual({ ok: false, status: 404, text: '<p>not here</p>', via: '1.2.3.4:8080' })
    expect(lastBody).toMatchObject({ url: 'https://site.test/x', format: 'raw', headers: { 'User-Agent': 'shodh' } })
    expect(lastAuth).toBe('Bearer tok')
  })

  it('throws on Setu-level errors instead of treating them as target responses', async () => {
    const get = createSetuFetch({ SETU_URL: base }, publicDns)
    await expect(get('https://down.test/')).rejects.toThrow('Setu: No working proxies in the pool.')
  })

  it('refuses to relay internal targets, so SETU_TOKEN is never sent for them', async () => {
    lastBody = {}
    const get = createSetuFetch({ SETU_URL: base, SETU_TOKEN: 'tok' }, publicDns)
    await expect(get('http://169.254.169.254/latest/meta-data/')).rejects.toThrow(BlockedUrlError)
    await expect(get('file:///etc/passwd')).rejects.toThrow(BlockedUrlError)
    expect(lastBody).toEqual({})
  })

  it('requires SETU_URL', () => {
    expect(() => createSetuFetch({})).toThrow(/SETU_URL/)
  })
})

describe('isBlockedAddress', () => {
  it.each([
    '127.0.0.1',
    '10.1.2.3',
    '172.20.0.1',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '::1',
    '::',
    '::ffff:7f00:1',
    '::ffff:127.0.0.1',
    'fd00::1',
    'fe80::1%eth0',
    'not-an-ip',
  ])('blocks %s', (ip) => expect(isBlockedAddress(ip)).toBe(true))

  it.each(['93.184.216.34', '8.8.8.8', '2606:4700:4700::1111'])('allows %s', (ip) =>
    expect(isBlockedAddress(ip)).toBe(false),
  )
})

describe('assertPublicUrl', () => {
  it('allows http(s) URLs whose host resolves to public addresses', async () => {
    const url = await assertPublicUrl('https://example.test/recent', publicDns)
    expect(url.hostname).toBe('example.test')
  })

  it.each([
    'http://127.0.0.1:3000/',
    'http://169.254.169.254/latest/meta-data/',
    'http://[::1]/',
    'http://[::ffff:127.0.0.1]/',
    'http://0x7f.1/',
    'http://2130706433/',
    'file:///etc/passwd',
    'ftp://example.test/',
    'https://user:pw@example.test/',
    'not a url',
  ])('rejects %s', async (raw) => {
    await expect(assertPublicUrl(raw, publicDns)).rejects.toThrow(BlockedUrlError)
  })

  it('checks every address the name resolves to, not just the hostname', async () => {
    const rebinding = { resolve: async () => ['93.184.216.34', '10.0.0.5'] }
    await expect(assertPublicUrl('https://sneaky.test/', rebinding)).rejects.toThrow(/private, loopback or link-local/)
    await expect(assertPublicUrl('https://localhost/')).rejects.toThrow(BlockedUrlError)
  })

  it('rejects names that do not resolve', async () => {
    const nxdomain = { resolve: async () => Promise.reject(new Error('ENOTFOUND')) }
    await expect(assertPublicUrl('https://nowhere.test/', nxdomain)).rejects.toThrow(/Could not resolve/)
  })
})

describe('createDirectFetch', () => {
  let target: http.Server
  let targetBase: string
  let hits: string[] = []

  beforeAll(async () => {
    target = http.createServer((req, res) => {
      hits.push(req.url ?? '')
      if (req.url === '/to-metadata') {
        res.writeHead(302, { Location: 'http://169.254.169.254/latest/meta-data/' })
        return res.end()
      }
      if (req.url === '/to-page') {
        res.writeHead(301, { Location: '/page' })
        return res.end()
      }
      res.writeHead(200, { 'Content-Type': 'text/html' })
      res.end('<p>hello</p>')
    })
    await new Promise<void>((r) => target.listen(0, '127.0.0.1', () => r()))
    targetBase = `http://127.0.0.1:${(target.address() as AddressInfo).port}`
  })
  afterAll(() => target.close())

  // Treat only the test server's own address as public, so redirects can be exercised locally.
  const onlyTestServer = { isBlocked: (ip: string) => ip !== '127.0.0.1' && isBlockedAddress(ip) }

  it('never connects to loopback with the default guard', async () => {
    hits = []
    await expect(createDirectFetch()(`${targetBase}/page`)).rejects.toThrow(BlockedUrlError)
    await expect(createDirectFetch()(`${targetBase.replace('127.0.0.1', 'localhost')}/page`)).rejects.toThrow(BlockedUrlError)
    expect(hits).toEqual([])
  })

  it('follows redirects to allowed hosts', async () => {
    const r = await createDirectFetch(onlyTestServer)(`${targetBase}/to-page`)
    expect(r).toEqual({ ok: true, status: 200, text: '<p>hello</p>', via: null })
  })

  it('refuses a redirect to an internal address', async () => {
    await expect(createDirectFetch(onlyTestServer)(`${targetBase}/to-metadata`)).rejects.toThrow(BlockedUrlError)
  })
})
