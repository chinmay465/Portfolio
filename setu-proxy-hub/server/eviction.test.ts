// Eviction: a proxy that keeps failing at the network level leaves the pool,
// and rotation carries on with the proxies that are left. Real sockets on
// localhost: small CONNECT proxies stand in for free proxies, and one of them
// can be switched to drop every connection it gets.
import http from 'node:http'
import net from 'node:net'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { proxiedFetch } from './fetcher.ts'
import { InvalidRequestError } from './httpClient.ts'
import { ProxyPool } from './pool.ts'

const open = { allowHttp: true, allowPrivate: true }
const port = (s: net.Server) => (s.address() as AddressInfo).port
const listen = (s: net.Server) => new Promise<void>((r) => s.listen(0, '127.0.0.1', () => r()))
const close = (s: net.Server) => new Promise<void>((r) => s.close(() => r()))

interface TestProxy {
  server: http.Server
  id: string
  /** CONNECT requests this proxy has received. */
  connects: number
  /** When true, every CONNECT is answered by dropping the connection. */
  broken: boolean
}

function connectProxy(): TestProxy {
  const proxy: TestProxy = { server: http.createServer(), id: '', connects: 0, broken: false }
  proxy.server.on('connect', (req: http.IncomingMessage, sock: net.Socket, head: Buffer) => {
    proxy.connects++
    if (proxy.broken) return sock.destroy()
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
  return proxy
}

let target: http.Server
let flaky: TestProxy
let steadyA: TestProxy
let steadyB: TestProxy

beforeAll(async () => {
  target = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' })
    res.end('ok')
  })
  flaky = connectProxy()
  steadyA = connectProxy()
  steadyB = connectProxy()
  await Promise.all([listen(target), listen(flaky.server), listen(steadyA.server), listen(steadyB.server)])
  for (const p of [flaky, steadyA, steadyB]) p.id = `127.0.0.1:${port(p.server)}`
})

afterAll(async () => {
  await Promise.all([close(target), close(flaky.server), close(steadyA.server), close(steadyB.server)])
})

beforeEach(() => {
  for (const p of [flaky, steadyA, steadyB]) {
    p.broken = false
    p.connects = 0
  }
})

/** A pool holding the three local proxies, with refresh and refill turned off. */
function makePool(): ProxyPool {
  const pool = new ProxyPool({ sources: [], directIp: null, refreshMs: 0, minAlive: 0, checkTimeoutMs: 2000 })
  pool.seed([flaky, steadyA, steadyB].map((p) => ({ host: '127.0.0.1', port: port(p.server) })))
  return pool
}

const ids = (pool: ProxyPool) => pool.snapshot().proxies.map((p) => p.address).sort()
const pageUrl = () => `http://127.0.0.1:${port(target)}/page`

/** One request through the flaky proxy only: the other two are excluded. */
const fetchViaFlaky = (pool: ProxyPool) =>
  proxiedFetch(pool, pageUrl(), {
    guard: open,
    attempts: 1,
    timeoutMs: 2000,
    exclude: new Set([steadyA.id, steadyB.id]),
  })

describe('eviction of failing proxies', () => {
  it('evicts a proxy after three network failures in a row, and not before', async () => {
    const pool = makePool()
    let updates = 0
    pool.on('update', () => updates++)
    flaky.broken = true

    await expect(fetchViaFlaky(pool)).rejects.toThrow(/All 1 proxies failed/)
    await expect(fetchViaFlaky(pool)).rejects.toThrow(/All 1 proxies failed/)
    expect(flaky.connects).toBe(2)
    // Two strikes: still in the pool, but no longer counted as healthy.
    expect(ids(pool)).toContain(flaky.id)
    expect(pool.health()).toMatchObject({ poolSize: 3, healthy: 2 })
    expect(pool.snapshot().proxies.find((p) => p.address === flaky.id)).toMatchObject({ failures: 2, consecutiveFails: 2 })

    await expect(fetchViaFlaky(pool)).rejects.toThrow(/All 1 proxies failed/)
    expect(ids(pool)).toEqual([steadyA.id, steadyB.id].sort())
    expect(pool.health()).toMatchObject({ poolSize: 2, healthy: 2 })
    expect(updates).toBeGreaterThan(0)

    // Gone for good: even when it's the only proxy allowed, it is never picked again.
    await expect(fetchViaFlaky(pool)).rejects.toThrow(/No working proxies/)
    expect(flaky.connects).toBe(3)
  })

  it('only counts failures in a row: a success in between resets the streak', async () => {
    const pool = makePool()

    flaky.broken = true
    await expect(fetchViaFlaky(pool)).rejects.toThrow()
    await expect(fetchViaFlaky(pool)).rejects.toThrow()

    flaky.broken = false
    const ok = await fetchViaFlaky(pool)
    expect(ok).toMatchObject({ status: 200, proxy: flaky.id })
    expect(pool.snapshot().proxies.find((p) => p.address === flaky.id)).toMatchObject({ consecutiveFails: 0 })

    flaky.broken = true
    await expect(fetchViaFlaky(pool)).rejects.toThrow()
    await expect(fetchViaFlaky(pool)).rejects.toThrow()
    expect(ids(pool)).toContain(flaky.id) // 4 failures in all, but only 2 in a row

    await expect(fetchViaFlaky(pool)).rejects.toThrow()
    expect(ids(pool)).not.toContain(flaky.id)
  })

  it('keeps rotating through the remaining proxies while a failing one is evicted', async () => {
    const pool = makePool()
    flaky.broken = true

    // Normal traffic: whenever a request lands on the flaky proxy it retries on
    // another one, so callers never see the failure while it is being evicted.
    for (let i = 0; i < 100 && ids(pool).includes(flaky.id); i++) {
      const r = await proxiedFetch(pool, pageUrl(), { guard: open, timeoutMs: 2000 })
      expect(r.status).toBe(200)
      expect(r.body.toString()).toBe('ok')
      expect([steadyA.id, steadyB.id]).toContain(r.proxy)
    }
    expect(ids(pool)).toEqual([steadyA.id, steadyB.id].sort())
    expect(flaky.connects).toBe(3)

    // After eviction, requests spread over both remaining proxies and never
    // touch the evicted one again.
    const used = new Set<string>()
    const before = { a: steadyA.connects, b: steadyB.connects }
    for (let i = 0; i < 30; i++) {
      const r = await proxiedFetch(pool, pageUrl(), { guard: open, timeoutMs: 2000 })
      expect(r).toMatchObject({ status: 200, attempts: 1 })
      used.add(r.proxy)
    }
    expect([...used].sort()).toEqual([steadyA.id, steadyB.id].sort())
    expect(steadyA.connects - before.a + (steadyB.connects - before.b)).toBe(30)
    expect(flaky.connects).toBe(3)
    expect(pool.health()).toMatchObject({ poolSize: 2, healthy: 2 })
  })
})

describe('target statuses are not proxy failures', () => {
  let status = 503
  let blocking: http.Server

  beforeAll(async () => {
    blocking = http.createServer((_req, res) => {
      res.writeHead(status, { 'Content-Type': 'text/plain' })
      res.end('nope')
    })
    await listen(blocking)
  })
  afterAll(() => close(blocking))

  const blockedUrl = () => `http://127.0.0.1:${port(blocking)}/page`

  for (const code of [403, 407, 429, 503, 504]) {
    it(`keeps every proxy in the pool when the target answers ${code}`, async () => {
      status = code
      const pool = makePool()

      for (let i = 0; i < 5; i++) {
        const r = await proxiedFetch(pool, blockedUrl(), { guard: open, timeoutMs: 2000 })
        // Still retried on the other proxies, and the last answer is handed back.
        expect(r).toMatchObject({ status: code, attempts: 3 })
      }

      expect(pool.size).toBe(3)
      expect(pool.health()).toMatchObject({ poolSize: 3, healthy: 3 })
      for (const p of pool.snapshot().proxies) expect(p.consecutiveFails).toBe(0)
      // The pool still serves a fetch afterwards (the sixth one used to throw NoProxyError).
      status = 200
      await expect(proxiedFetch(pool, blockedUrl(), { guard: open, timeoutMs: 2000 })).resolves.toMatchObject({ status: 200 })
    })
  }

  it('still evicts a proxy that answers 407 to CONNECT itself', async () => {
    const pool = makePool()
    const stingy = http.createServer()
    stingy.on('connect', (_req, sock: net.Socket) => sock.end('HTTP/1.1 407 Proxy Authentication Required\r\n\r\n'))
    await listen(stingy)
    try {
      const id = `127.0.0.1:${port(stingy)}`
      pool.seed([{ host: '127.0.0.1', port: port(stingy) }])
      status = 200
      const only = () => proxiedFetch(pool, blockedUrl(), { guard: open, attempts: 1, timeoutMs: 2000, exclude: new Set([flaky.id, steadyA.id, steadyB.id]) })
      for (let i = 0; i < 3; i++) await expect(only()).rejects.toThrow(/proxy refused CONNECT \(407\)/)
      expect(ids(pool)).not.toContain(id)
    } finally {
      await close(stingy)
    }
  })
})

describe('invalid request headers', () => {
  const badHeaders: Record<string, string>[] = [{ 'bad name': 'x' }, { 'X-Test': 'line\r\nInjected: 1' }]

  it('are rejected before any tunnel is opened and never count against a proxy', async () => {
    const pool = makePool()
    for (let i = 0; i < 3; i++) {
      for (const headers of badHeaders) {
        await expect(proxiedFetch(pool, pageUrl(), { guard: open, attempts: 1, timeoutMs: 2000, headers })).rejects.toBeInstanceOf(InvalidRequestError)
      }
    }
    expect(ids(pool)).toEqual([flaky.id, steadyA.id, steadyB.id].sort())
    expect(pool.health()).toMatchObject({ poolSize: 3, healthy: 3 })
    expect(pool.snapshot().proxies.every((p) => p.failures === 0 && p.consecutiveFails === 0)).toBe(true)
    expect(flaky.connects + steadyA.connects + steadyB.connects).toBe(0)
  })
})
