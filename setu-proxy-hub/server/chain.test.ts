// End-to-end: real sockets on localhost. A tiny CONNECT proxy plays the role
// of a "free proxy", a local HTTP server plays the target site.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from './app.ts'
import { proxiedFetch } from './fetcher.ts'
import { ProxyPool } from './pool.ts'
import { TunnelServer } from './tunnelServer.ts'

const open = { allowHttp: true, allowPrivate: true }
const port = (s: net.Server) => (s.address() as AddressInfo).port
const listen = (s: net.Server) => new Promise<void>((r) => s.listen(0, '127.0.0.1', () => r()))

let connects = 0
let target: http.Server
let judge: http.Server
let upstream: http.Server
let deadPort: number

beforeAll(async () => {
  target = http.createServer((req, res) => {
    if (req.url === '/redirect') {
      res.writeHead(302, { Location: '/page' })
      return res.end()
    }
    if (req.url === '/echo') {
      let body = ''
      req.on('data', (c) => (body += c))
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ method: req.method, body, test: req.headers['x-test'] ?? null }))
      })
      return
    }
    if (req.url === '/blocked') {
      res.writeHead(429)
      return res.end('slow down')
    }
    res.writeHead(200, { 'Content-Type': 'text/html' })
    res.end(`<html><head><title>Target</title></head><body><p>hello via ${req.headers['user-agent']?.slice(0, 7)}</p></body></html>`)
  })
  judge = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end('{"ip":"198.51.100.7"}')
  })
  upstream = http.createServer()
  upstream.on('connect', (req: http.IncomingMessage, sock: net.Socket, head: Buffer) => {
    connects++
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
  await Promise.all([listen(target), listen(judge), listen(upstream)])
  const tmp = net.createServer()
  await listen(tmp)
  deadPort = port(tmp)
  await new Promise<void>((r) => tmp.close(() => r()))
})

afterAll(() => {
  target.close()
  judge.close()
  upstream.close()
})

function makePool() {
  return new ProxyPool({
    sources: [{ name: 'test', url: 'https://unused.test' }],
    judgeUrl: `http://127.0.0.1:${port(judge)}/`,
    directIp: null,
    checkTimeoutMs: 2000,
    refreshMs: 0,
    minAlive: 0,
    loadList: async () => [
      { host: '127.0.0.1', port: port(upstream) },
      { host: '127.0.0.1', port: deadPort },
    ],
  })
}

describe('proxy chain', () => {
  it('refresh keeps only proxies that pass the judge', async () => {
    const pool = makePool()
    await pool.refresh()
    const snap = pool.snapshot()
    expect(snap.alive).toBe(1)
    expect(snap.proxies[0].address).toBe(`127.0.0.1:${port(upstream)}`)
    expect(snap.proxies[0].exitIp).toBe('198.51.100.7')
    expect(snap.sources).toEqual([{ name: 'test', count: 2, error: null }])
  })

  it('drops transparent proxies that reveal our own IP', async () => {
    const pool = new ProxyPool({ ...makePool().opts, directIp: '198.51.100.7' })
    await pool.refresh()
    expect(pool.size).toBe(0)
  })

  it('never drops pinned (your own) proxies on refresh or failure', async () => {
    const pool = makePool()
    pool.seed([{ host: '127.0.0.1', port: deadPort }], 'manual', true)
    await pool.refresh()
    expect(pool.snapshot().proxies.map((p) => p.address)).toContain(`127.0.0.1:${deadPort}`)
    for (let i = 0; i < 4; i++) pool.reportFailure(`127.0.0.1:${deadPort}`, true)
    expect(pool.size).toBe(2)
  })

  it('fetches through a proxy, follows redirects, and rotates past dead proxies', async () => {
    const pool = makePool()
    pool.seed([{ host: '127.0.0.1', port: deadPort }, { host: '127.0.0.1', port: port(upstream) }])
    const before = connects
    for (let i = 0; i < 5; i++) {
      const r = await proxiedFetch(pool, `http://127.0.0.1:${port(target)}/redirect`, { guard: open, timeoutMs: 3000 })
      expect(r.status).toBe(200)
      expect(r.finalUrl).toMatch(/\/page$/)
      expect(r.body.toString()).toContain('hello via Mozilla')
      expect(r.proxy).toBe(`127.0.0.1:${port(upstream)}`)
    }
    expect(connects - before).toBeGreaterThanOrEqual(10) // 2 hops x 5 fetches
    // Dead proxy accumulates hard failures and is evicted after 3.
    for (let i = 0; i < 5 && pool.size > 1; i++) {
      await proxiedFetch(pool, `http://127.0.0.1:${port(target)}/page`, { guard: open, timeoutMs: 3000 })
    }
    expect(pool.size).toBe(1)
  })

  it('returns the last response when every proxy is blocked', async () => {
    const pool = makePool()
    pool.seed([{ host: '127.0.0.1', port: port(upstream) }])
    const r = await proxiedFetch(pool, `http://127.0.0.1:${port(target)}/blocked`, { guard: open })
    expect(r.status).toBe(429)
    expect(pool.size).toBe(1) // soft failure — not evicted
  })

  it('local tunnel chains CONNECT through the pool', async () => {
    const pool = makePool()
    pool.seed([{ host: '127.0.0.1', port: port(upstream) }])
    const tunnel = new TunnelServer(pool, { port: 0, guard: open, allowedPorts: [port(target)] })
    const tport = await tunnel.listen()
    const before = connects

    const body = await new Promise<string>((resolve, reject) => {
      const req = http.request({ host: '127.0.0.1', port: tport, method: 'CONNECT', path: `127.0.0.1:${port(target)}` })
      req.on('connect', (res, socket) => {
        expect(res.statusCode).toBe(200)
        socket.write(`GET /page HTTP/1.1\r\nHost: x\r\nUser-Agent: curl/8\r\nConnection: close\r\n\r\n`)
        let data = ''
        socket.on('data', (c) => (data += c))
        socket.on('end', () => resolve(data))
      })
      req.on('error', reject)
      req.end()
    })
    expect(body).toContain('hello via curl/8')
    expect(connects - before).toBe(1)
    expect(tunnel.stats.total).toBe(1)
    expect(tunnel.stats.recent[0]).toMatchObject({ host: '127.0.0.1', ok: true })

    // Disallowed port is refused before touching the pool.
    const code = await new Promise<number>((resolve) => {
      const req = http.request({ host: '127.0.0.1', port: tport, method: 'CONNECT', path: '127.0.0.1:25' })
      req.on('connect', (res, s) => {
        s.destroy()
        resolve(res.statusCode ?? 0)
      })
      req.end()
    })
    expect(code).toBe(403)
    await tunnel.close()
  })

  it('refresh does not bring back a proxy banned while the refresh ran', async () => {
    const pool = new ProxyPool({
      ...makePool().opts,
      concurrency: 1,
      loadList: async () => [{ host: '127.0.0.1', port: port(upstream) }, { host: '127.0.0.1', port: deadPort }],
    })
    const good = `127.0.0.1:${port(upstream)}`
    const check = pool.check.bind(pool)
    pool.check = async (addr) => {
      const r = await check(addr)
      // The second check runs after the first proxy joined the pool: ban it meanwhile.
      if (addr.port === deadPort) pool.ban(good)
      return r
    }
    await pool.refresh()
    expect(pool.isBanned(good)).toBe(true)
    expect(pool.size).toBe(0)
  })

  it('tunnel refuses private targets in any spelling', async () => {
    const pool = makePool()
    pool.seed([{ host: '127.0.0.1', port: port(upstream) }])
    const tunnel = new TunnelServer(pool, { port: 0, guard: { allowHttp: false, allowPrivate: false } })
    const tport = await tunnel.listen()
    const connect = (target: string) =>
      new Promise<number>((resolve) => {
        const req = http.request({ host: '127.0.0.1', port: tport, method: 'CONNECT', path: target })
        req.on('connect', (res, s) => {
          s.destroy()
          resolve(res.statusCode ?? 0)
        })
        req.on('error', () => resolve(0))
        req.end()
      })
    const before = connects
    for (const t of ['2130706433:443', '0x7f.1:443', 'localhost.:443', '[::ffff:127.0.0.1]:443', '169.254.169.254:443', 'intranet-box:443', '[::127.0.0.1]:443', '[2002:7f00:1::]:443']) {
      expect(await connect(t), t).toBe(403)
    }
    expect(connects).toBe(before)
    await tunnel.close()
  })

  it('tunnel blocks plain http by default', async () => {
    const pool = makePool()
    const tunnel = new TunnelServer(pool, { port: 0, guard: { allowHttp: false, allowPrivate: true } })
    const tport = await tunnel.listen()
    const status = await new Promise<number>((resolve) => {
      http.get({ host: '127.0.0.1', port: tport, path: 'http://example.com/' }, (res) => {
        res.resume()
        resolve(res.statusCode ?? 0)
      })
    })
    expect(status).toBe(403)
    await tunnel.close()
  })
})

// A "free proxy" that intercepts HTTPS: whatever host you CONNECT to, it
// answers TLS itself with a self-signed certificate.
describe('HTTPS interception', () => {
  let mitm: http.Server
  let fake: https.Server
  beforeAll(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'setu-mitm-'))
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=example.com',
      '-keyout', path.join(dir, 'k.pem'), '-out', path.join(dir, 'c.pem')], { stdio: 'ignore' })
    fake = https.createServer({ key: fs.readFileSync(path.join(dir, 'k.pem')), cert: fs.readFileSync(path.join(dir, 'c.pem')) }, (_req, res) => {
      res.end('{"ip":"203.0.113.50"}')
    })
    await listen(fake)
    mitm = http.createServer()
    mitm.on('connect', (_req: http.IncomingMessage, sock: net.Socket) => {
      const up = net.connect(port(fake), '127.0.0.1', () => {
        sock.write('HTTP/1.1 200 Connection Established\r\n\r\n')
        up.pipe(sock)
        sock.pipe(up)
      })
      up.on('error', () => sock.destroy())
      sock.on('error', () => up.destroy())
    })
    await listen(mitm)
  })
  afterAll(() => {
    mitm.close()
    fake.close()
  })

  it('bans a proxy that presents a fake certificate, and never re-adds it', async () => {
    const pool = makePool()
    pool.seed([{ host: '127.0.0.1', port: port(mitm) }, { host: '127.0.0.1', port: port(upstream) }])
    // Through the honest proxy this would reach the real site; through the MITM it hits the fake cert.
    const used = new Set<string>([`127.0.0.1:${port(upstream)}`])
    await expect(proxiedFetch(pool, 'https://example.com/', { guard: open, attempts: 1, exclude: used })).rejects.toThrow(/certificate/)
    expect(pool.isBanned(`127.0.0.1:${port(mitm)}`)).toBe(true)
    expect(pool.snapshot().banned).toBe(1)
    expect(pool.size).toBe(1)
  })

  it('validation also bans intercepting proxies', async () => {
    const pool = new ProxyPool({
      ...makePool().opts,
      judgeUrl: 'https://example.com/ip',
      loadList: async () => [{ host: '127.0.0.1', port: port(mitm) }],
    })
    await pool.refresh()
    expect(pool.size).toBe(0)
    expect(pool.isBanned(`127.0.0.1:${port(mitm)}`)).toBe(true)
  })
})

describe('HTTP API', () => {
  let server: http.Server
  let base: string
  beforeAll(async () => {
    const pool = makePool()
    pool.seed([{ host: '127.0.0.1', port: port(upstream) }])
    server = createApp({ pool, guard: open, tunnel: null, token: 's3cret', locked: false }).listen(0, '127.0.0.1')
    await new Promise((r) => server.once('listening', r))
    base = `http://127.0.0.1:${port(server)}`
  })
  afterAll(() => server.close())

  it('requires the token', async () => {
    expect((await fetch(`${base}/api/pool`)).status).toBe(401)
    expect((await fetch(`${base}/api/pool`, { headers: { Authorization: 'Bearer s3cre' } })).status).toBe(401)
    expect((await fetch(`${base}/api/pool`, { headers: { Authorization: 'Bearer s3cret' } })).status).toBe(200)
    expect((await fetch(`${base}/api/config`)).status).toBe(200)
  })

  it('serves reader and raw formats', async () => {
    const auth = { Authorization: 'Bearer s3cret' }
    const url = encodeURIComponent(`http://127.0.0.1:${port(target)}/page`)
    const reader = (await (await fetch(`${base}/api/fetch?format=reader&url=${url}`, { headers: auth })).json()) as {
      meta: { status: number }
      page: { title: string }
    }
    expect(reader.meta.status).toBe(200)
    expect(reader.page.title).toBe('Target')

    const raw = await fetch(`${base}/api/fetch?format=raw&url=${url}`, { headers: auth })
    expect(raw.status).toBe(200)
    expect(raw.headers.get('content-security-policy')).toContain('sandbox')
    expect(raw.headers.get('x-setu-proxy')).toBe(`127.0.0.1:${port(upstream)}`)
    expect(await raw.text()).toContain('<title>Target</title>')
  })

  it('rejects bad request headers without blaming the proxies', async () => {
    const pool = makePool()
    pool.seed([{ host: '127.0.0.1', port: port(upstream) }])
    const s = createApp({ pool, guard: open, tunnel: null, token: null, locked: false }).listen(0, '127.0.0.1')
    await new Promise((r) => s.once('listening', r))
    const post = (body: unknown) =>
      fetch(`http://127.0.0.1:${port(s)}/api/fetch`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const url = `http://127.0.0.1:${port(target)}/echo`

    for (const headers of [{ 'bad name': 'x' }, { 'X-Test': 'line\r\nInjected: 1' }, { 'X-Test': { nested: true } }, ['X-Test']]) {
      const r = await post({ url, headers })
      expect(r.status).toBe(400)
    }
    expect(pool.snapshot().proxies[0]).toMatchObject({ failures: 0, successes: 0 })

    // Valid headers go through; a body is only sent with POST.
    const get = (await (await post({ url, method: 'GET', body: 'ignored', headers: { 'X-Test': 'yes' } })).json()) as { body: string }
    expect(JSON.parse(get.body)).toEqual({ method: 'GET', body: '', test: 'yes' })
    const sent = (await (await post({ url, method: 'post', body: 'q=1' })).json()) as { body: string }
    expect(JSON.parse(sent.body)).toMatchObject({ method: 'POST', body: 'q=1' })

    // Not JSON, and not GET or POST.
    expect((await fetch(`http://127.0.0.1:${port(s)}/api/fetch`, { method: 'POST', body: 'url=x' })).status).toBe(400)
    expect((await fetch(`http://127.0.0.1:${port(s)}/api/fetch?url=${encodeURIComponent(url)}`, { method: 'DELETE' })).status).toBe(405)
    s.close()
  })

  it('search answers 503 while the pool is empty', async () => {
    const s = createApp({ pool: makePool(), guard: open, tunnel: null, token: null, locked: false }).listen(0, '127.0.0.1')
    await new Promise((r) => s.once('listening', r))
    const r = await fetch(`http://127.0.0.1:${port(s)}/api/search?q=hello`)
    expect(r.status).toBe(503)
    expect(((await r.json()) as { error: string }).error).toMatch(/No working proxies/)
    s.close()
  })

  it('search with an empty pool starts a refill before answering 503', async () => {
    let loads = 0
    const pool = new ProxyPool({
      sources: [{ name: 'test', url: 'https://unused.test' }],
      judgeUrl: `http://127.0.0.1:${port(judge)}/`,
      directIp: null,
      refreshMs: 0,
      minAlive: 1,
      loadList: async () => {
        loads++
        return []
      },
    })
    const s = createApp({ pool, guard: open, tunnel: null, token: null, locked: false }).listen(0, '127.0.0.1')
    await new Promise((r) => s.once('listening', r))
    const r = await fetch(`http://127.0.0.1:${port(s)}/api/search?q=hello`)
    expect(r.status).toBe(503)
    expect(((await r.json()) as { error: string }).error).toMatch(/warming up/)
    expect(loads).toBe(1)
    s.close()
  })

  it('answers HEAD on /fetch like GET, without a body', async () => {
    const url = encodeURIComponent(`http://127.0.0.1:${port(target)}/page`)
    const r = await fetch(`${base}/api/fetch?format=raw&url=${url}`, { method: 'HEAD', headers: { Authorization: 'Bearer s3cret' } })
    expect(r.status).toBe(200)
    expect(r.headers.get('x-setu-proxy')).toBe(`127.0.0.1:${port(upstream)}`)
    expect(await r.text()).toBe('')
  })

  it('locked public deploy refuses to relay', async () => {
    const s = createApp({ pool: makePool(), guard: open, tunnel: null, token: null, locked: true }).listen(0, '127.0.0.1')
    await new Promise((r) => s.once('listening', r))
    const r = await fetch(`http://127.0.0.1:${port(s)}/api/fetch?url=https://example.com`)
    expect(r.status).toBe(403)
    expect((await fetch(`http://127.0.0.1:${port(s)}/health`)).status).toBe(200)
    s.close()
  })

  it('/health reports pool size, healthy count and last refresh without a token', async () => {
    const pool = makePool()
    const s = createApp({ pool, guard: open, tunnel: null, token: 's3cret', locked: false }).listen(0, '127.0.0.1')
    await new Promise((r) => s.once('listening', r))
    const health = async () => {
      const r = await fetch(`http://127.0.0.1:${port(s)}/health`)
      expect(r.status).toBe(200)
      expect(r.headers.get('cache-control')).toBe('no-store')
      return (await r.json()) as { status: string; poolSize: number; healthy: number; lastRefreshAt: string | null }
    }

    // Cold start: empty pool, never refreshed, but the service is up.
    expect(await health()).toMatchObject({ status: 'ok', poolSize: 0, healthy: 0, lastRefreshAt: null })

    const before = Date.now()
    await pool.refresh()
    const after = await health()
    expect(after).toMatchObject({ poolSize: 1, healthy: 1 })
    expect(Date.parse(after.lastRefreshAt!)).toBeGreaterThanOrEqual(before)

    // One network failure keeps the proxy in the pool but not in the healthy count.
    pool.reportFailure(`127.0.0.1:${port(upstream)}`, true)
    expect(await health()).toMatchObject({ poolSize: 1, healthy: 0 })
    s.close()
  })
})
