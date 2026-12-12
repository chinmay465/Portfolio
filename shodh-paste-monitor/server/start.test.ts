import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from './app.ts'
import type { AppOptions } from './app.ts'
import { assertPublicUrl } from './net.ts'
import type { SourceSpec } from './providers/index.ts'
import { createFakeSource } from './testing/fakeSource.ts'

// /api/start must refuse html sources that point the server at internal hosts,
// before any provider is built or any request is made.

const TOKEN = 'test-token'
const servers: http.Server[] = []
let built: SourceSpec[][] = []

async function startApp(options: Partial<AppOptions> = {}): Promise<string> {
  const { app, monitor } = createApp({
    distDir: null,
    accessToken: TOKEN,
    buildProviders: (sources) => {
      built.push(sources)
      return [createFakeSource().provider]
    },
    ...options,
  })
  const server = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  server.on('close', () => monitor.stop())
  servers.push(server)
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

function post(base: string, body: unknown, token: string | null = TOKEN): Promise<Response> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  return fetch(`${base}/api/start`, { method: 'POST', headers, body: JSON.stringify(body) })
}

const html = (options: Record<string, unknown>): SourceSpec => ({
  type: 'html',
  options: { name: 'site', linkSelector: 'a', ...options },
})

// A local "internal" service that must never be reached.
let internal: http.Server
let internalUrl: string
let internalHits = 0

beforeAll(async () => {
  internal = http.createServer((_req, res) => {
    internalHits++
    res.end('<a href="/secret">secret</a>')
  })
  await new Promise<void>((r) => internal.listen(0, '127.0.0.1', () => r()))
  internalUrl = `http://127.0.0.1:${(internal.address() as AddressInfo).port}/`
})

afterEach(async () => {
  built = []
  for (const s of servers.splice(0)) {
    s.closeAllConnections()
    await new Promise<void>((r) => s.close(() => r()))
  }
})

afterAll(() => internal.close())

describe('POST /api/start with html sources', () => {
  it.each([
    ['loopback', () => internalUrl],
    ['cloud metadata', () => 'http://169.254.169.254/latest/meta-data/'],
    ['localhost by name', () => internalUrl.replace('127.0.0.1', 'localhost')],
    ['IPv6 loopback', () => 'http://[::1]/'],
    ['a non-http scheme', () => 'file:///etc/passwd'],
  ])('returns 400 for an archive URL on %s', async (_label, archiveUrl) => {
    const base = await startApp()
    const res = await post(base, { keywords: ['acme'], sources: [html({ archiveUrl: archiveUrl() })] })

    expect(res.status).toBe(400)
    expect(((await res.json()) as { error: string }).error).toMatch(/private|http and https/)
    expect(built).toEqual([])
    expect(internalHits).toBe(0)
  })

  it('returns 400 for an internal baseUrl, which item links are resolved against', async () => {
    const base = await startApp({ checkUrl: (u) => assertPublicUrl(u, { resolve: async () => ['93.184.216.34'] }) })
    const res = await post(base, {
      keywords: ['acme'],
      sources: [html({ archiveUrl: 'https://paste.test/recent', baseUrl: 'http://169.254.169.254/' })],
    })
    expect(res.status).toBe(400)
    expect(built).toEqual([])
  })

  it('starts when the archive URL resolves to a public address', async () => {
    const base = await startApp({ checkUrl: (u) => assertPublicUrl(u, { resolve: async () => ['93.184.216.34'] }) })
    const source = html({ archiveUrl: 'https://paste.test/recent' })
    const res = await post(base, { keywords: ['acme'], sources: [source] })

    expect(res.status).toBe(200)
    expect(built).toEqual([[source]])
  })

  it('leaves mock-only starts alone', async () => {
    const base = await startApp()
    const res = await post(base, { keywords: ['acme'] })
    expect(res.status).toBe(200)
  })
})

describe('access token for html sources and Setu routing', () => {
  const publicSource = html({ archiveUrl: 'https://paste.test/recent' })
  const publicDns = { checkUrl: (u: string) => assertPublicUrl(u, { resolve: async () => ['93.184.216.34'] }) }

  it('turns html sources off when no token is configured', async () => {
    const base = await startApp({ ...publicDns, accessToken: null })
    const res = await post(base, { keywords: ['acme'], sources: [publicSource] })
    expect(res.status).toBe(403)
    expect(((await res.json()) as { error: string }).error).toMatch(/SHODH_TOKEN/)
    expect(built).toEqual([])

    const caps = (await (await fetch(`${base}/api/capabilities`)).json()) as { htmlSources: boolean }
    expect(caps.htmlSources).toBe(false)
  })

  it.each([
    ['no token', null],
    ['a wrong token', 'nope'],
  ])('returns 401 for an html source with %s', async (_label, token) => {
    const base = await startApp(publicDns)
    const res = await post(base, { keywords: ['acme'], sources: [publicSource] }, token)
    expect(res.status).toBe(401)
    expect(built).toEqual([])
  })

  it('returns 401 for viaSetu without the token, whatever the source type', async () => {
    const base = await startApp(publicDns)
    const res = await post(base, { keywords: ['acme'], sources: [{ type: 'mock', options: { viaSetu: true } }] }, null)
    expect(res.status).toBe(401)
  })

  it('checks the token before looking at the URL', async () => {
    const base = await startApp()
    const res = await post(base, { keywords: ['acme'], sources: [html({ archiveUrl: internalUrl })] }, null)
    expect(res.status).toBe(401)
    expect(internalHits).toBe(0)
  })

  it('still lets anyone start mock and pastebin sources', async () => {
    const base = await startApp({ accessToken: null })
    const res = await post(base, { keywords: ['acme'], sources: [{ type: 'mock' }, { type: 'pastebin' }] }, null)
    expect(res.status).toBe(200)
  })

  it('reports htmlSources in /api/capabilities when a token is set', async () => {
    const base = await startApp()
    const caps = (await (await fetch(`${base}/api/capabilities`)).json()) as { htmlSources: boolean }
    expect(caps.htmlSources).toBe(true)
  })
})
