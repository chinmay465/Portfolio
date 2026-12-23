import { createHash, timingSafeEqual } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import express from 'express'
import type { NextFunction, Request, Response } from 'express'
import { proxiedFetch, NoProxyError } from './fetcher.ts'
import { InvalidRequestError } from './httpClient.ts'
import { GuardError } from './guard.ts'
import type { GuardOptions } from './guard.ts'
import type { ProxyPool } from './pool.ts'
import { toReader } from './reader.ts'
import { ENGINES, proxiedSearch } from './search.ts'
import type { Engine } from './search.ts'
import type { TunnelServer } from './tunnelServer.ts'

export interface AppDeps {
  pool: ProxyPool
  guard: GuardOptions
  tunnel: TunnelServer | null
  /** Bearer token required for every API call except /api/config. null = open (local use only). */
  token: string | null
  /** Public deploy with no token: refuse to relay anything. */
  locked: boolean
  distDir?: string
  rateLimitPerMin?: number
}

/** Tiny fixed-window per-IP limiter — enough to stop one client hammering the pool. */
function rateLimiter(perMin: number) {
  const hits = new Map<string, { n: number; reset: number }>()
  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip ?? 'unknown'
    const now = Date.now()
    const h = hits.get(key)
    if (!h || h.reset < now) {
      hits.set(key, { n: 1, reset: now + 60000 })
      if (hits.size > 5000) hits.clear()
      return next()
    }
    if (++h.n > perMin) return res.status(429).json({ error: 'Too many requests — slow down.' })
    next()
  }
}

function fileTitle(u: string): string {
  const last = new URL(u).pathname.split('/').filter(Boolean).pop()
  try {
    return last ? decodeURIComponent(last) : u
  } catch {
    return last ?? u
  }
}

/** Constant-time token comparison (hashing first makes the lengths equal). */
function tokenMatches(given: string, token: string): boolean {
  const digest = (s: string) => createHash('sha256').update(s).digest()
  return timingSafeEqual(digest(given), digest(token))
}

/** Query-string or JSON flag: true for true, "1" and "true". */
const flag = (v: unknown) => v === true || v === '1' || v === 'true'

const HOP_BY_HOP = /^(host|connection|keep-alive|upgrade|te|trailer|proxy-.*|content-length|transfer-encoding)$/i

/** Caller-supplied request headers, minus hop-by-hop ones. Returns an error message for invalid input. */
function parseHeaders(raw: unknown): Record<string, string> | string {
  if (raw === undefined || raw === null) return {}
  if (typeof raw !== 'object' || Array.isArray(raw)) return 'headers must be an object of name: value pairs.'
  const entries = Object.entries(raw as Record<string, unknown>)
  if (entries.length > 50) return 'Send at most 50 headers.'
  const out: Record<string, string> = {}
  for (const [k, v] of entries) {
    if (HOP_BY_HOP.test(k)) continue
    const value = typeof v === 'string' || typeof v === 'number' ? String(v) : null
    if (value === null) return `Header ${k.slice(0, 60)} must be a string.`
    try {
      http.validateHeaderName(k)
      http.validateHeaderValue(k, value)
    } catch {
      return `Header ${JSON.stringify(k.slice(0, 60))} has an invalid name or value.`
    }
    out[k] = value
  }
  return out
}

function errorStatus(err: unknown): number {
  if (err instanceof GuardError || err instanceof InvalidRequestError) return 400
  if (err instanceof NoProxyError) return 503
  return 502
}

/**
 * Last-resort error handler. Express's default page prints the stack and server paths
 * outside production (Render doesn't set NODE_ENV), so every error is answered as JSON
 * instead. Client errors (bad JSON, body too large) keep their status with a generic
 * message; the detail goes to the server log only.
 */
function jsonErrorHandler(err: unknown, req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(err)
  const e = (err ?? {}) as { status?: unknown; statusCode?: unknown; type?: unknown }
  const raw = typeof e.status === 'number' ? e.status : typeof e.statusCode === 'number' ? e.statusCode : 500
  const code = raw >= 400 && raw < 600 ? raw : 500
  if (code < 500) {
    console.warn(`${req.method} ${req.path} -> ${code}: ${err instanceof Error ? err.message : String(err)}`)
    const error = e.type === 'entity.parse.failed' ? 'Request body must be valid JSON.' : (http.STATUS_CODES[code] ?? 'Bad request')
    return res.status(code).json({ error })
  }
  console.error(`${req.method} ${req.path} failed:`, err)
  return res.status(500).json({ error: 'Internal server error.' })
}

export function createApp(deps: AppDeps): express.Express {
  const { pool, guard, tunnel, token, locked } = deps
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 1)
  app.use(express.json({ limit: '256kb' }))

  /**
   * GET /health: liveness + pool summary for Render's health check. Public (no
   * token) and always 200 while the process is up: an empty pool right after a
   * cold start is normal, and failing here would make Render restart the service
   * before the first refresh finishes. Watch `healthy` for the pool's state.
   */
  app.get('/health', (_req, res) => {
    const h = pool.health()
    res.set('Cache-Control', 'no-store')
    res.json({
      status: 'ok',
      poolSize: h.poolSize,
      healthy: h.healthy,
      refreshing: h.refreshing,
      lastRefreshAt: h.lastRefreshAt === null ? null : new Date(h.lastRefreshAt).toISOString(),
      uptimeSec: Math.round(process.uptime()),
    })
  })

  app.get('/api/config', (_req, res) => {
    res.json({
      authRequired: Boolean(token),
      locked,
      allowHttp: guard.allowHttp,
      tunnel: tunnel ? { address: tunnel.stats.address } : null,
      engines: ENGINES,
    })
  })

  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (!token) return next()
    const header = req.get('authorization') ?? ''
    const given = header.startsWith('Bearer ') ? header.slice(7).trim() : String(req.query.token ?? '')
    if (!tokenMatches(given, token)) return res.status(401).json({ error: 'Missing or wrong token.' })
    next()
  })

  app.get('/api/pool', (_req, res) => res.json(pool.snapshot()))
  app.post('/api/pool/refresh', (_req, res) => {
    void pool.refresh()
    res.json({ ok: true, ...pool.snapshot() })
  })
  app.get('/api/tunnel', (_req, res) => res.json(tunnel ? tunnel.stats : { enabled: false }))

  const relay = express.Router()
  relay.use((_req, res, next) => {
    if (locked) {
      return res.status(403).json({ error: 'Relay disabled: this is a public deployment without SETU_TOKEN. Set SETU_TOKEN to enable /api/fetch and /api/search.' })
    }
    next()
  })
  relay.use(rateLimiter(deps.rateLimitPerMin ?? 60))

  /**
   * GET  /api/fetch?url=...&format=raw|reader|json[&sticky=1]
   * POST /api/fetch { url, method, headers, body, format }
   *
   * raw    → the upstream body with its status + content-type (drop-in for fetch()).
   * reader → { meta, page: { title, blocks, links } } — script-free view for the UI.
   * json   → { meta, body } as text.
   */
  relay.all('/fetch', async (req: Request, res: Response) => {
    // HEAD runs as GET (Express leaves the body out), as it always has.
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'POST') {
      return res.status(405).set('Allow', 'GET, HEAD, POST').json({ error: 'Use GET or POST.' })
    }
    const src = ((req.method === 'POST' ? req.body : req.query) ?? {}) as Record<string, unknown>
    const url = typeof src.url === 'string' ? src.url.trim() : ''
    const format = String(src.format ?? 'json')
    if (!url) return res.status(400).json({ error: 'url is required' })
    if (url.length > 8192) return res.status(400).json({ error: 'url is too long (8 KB at most).' })
    const headers = parseHeaders(src.headers)
    if (typeof headers === 'string') return res.status(400).json({ error: headers })
    const method = String(src.method ?? 'GET').toUpperCase()
    if (method !== 'GET' && method !== 'POST') return res.status(400).json({ error: 'method must be GET or POST.' })

    try {
      const r = await proxiedFetch(pool, url, {
        guard,
        method,
        // A body only goes with POST.
        body: method === 'POST' && typeof src.body === 'string' ? src.body : undefined,
        headers,
        stickyKey: flag(src.sticky) ? URL.parse(url)?.hostname : undefined,
      })
      const meta = { status: r.status, finalUrl: r.finalUrl, proxy: r.proxy, exitIp: r.exitIp, ms: r.ms, attempts: r.attempts, contentType: String(r.headers['content-type'] ?? '') }
      res.set({ 'X-Setu-Proxy': r.proxy, 'X-Setu-Exit-Ip': r.exitIp, 'X-Setu-Final-Url': r.finalUrl })

      if (format === 'raw') {
        // Never let a fetched page execute on Setu's own origin.
        res.set({
          'Content-Type': meta.contentType || 'application/octet-stream',
          'Content-Security-Policy': "sandbox; default-src 'none'",
          'X-Content-Type-Options': 'nosniff',
        })
        return res.status(r.status).send(r.body)
      }
      const text = r.body.toString('utf8')
      if (format === 'reader') {
        const isHtml = /html|xml/i.test(meta.contentType) || /^\s*</.test(text)
        const page = isHtml ? toReader(text, r.finalUrl) : { title: fileTitle(r.finalUrl), description: '', blocks: [{ kind: 'pre' as const, text: text.slice(0, 200000) }], links: [] }
        return res.json({ meta, page })
      }
      return res.json({ meta, body: text })
    } catch (err) {
      return res.status(errorStatus(err)).json({ error: err instanceof Error ? err.message : String(err) })
    }
  })

  relay.get('/search', async (req: Request, res: Response) => {
    const q = String(req.query.q ?? '').trim()
    if (!q) return res.status(400).json({ error: 'q is required' })
    const engine = ENGINES.includes(req.query.engine as Engine) ? (req.query.engine as Engine) : undefined
    if (!pool.size) {
      // pick() would have started a refill; this early answer must too.
      pool.maybeRefill()
      return res.status(503).json({ error: pool.refreshing ? 'Proxy pool is still warming up — try again in a few seconds.' : 'No working proxies in the pool. Refresh it.', tried: [] })
    }
    try {
      res.json(await proxiedSearch(pool, q.slice(0, 300), guard, engine))
    } catch (err) {
      res.status(errorStatus(err)).json({ error: err instanceof Error ? err.message : String(err), tried: (err as { tried?: unknown }).tried ?? [] })
    }
  })

  app.use('/api', relay)

  if (deps.distDir && fs.existsSync(deps.distDir)) {
    app.use(express.static(deps.distDir))
    app.get('*', (_req: Request, res: Response) => res.sendFile(path.join(deps.distDir!, 'index.html')))
  }
  // Must come last: it catches errors from express.json above and from every route.
  app.use(jsonErrorHandler)
  return app
}
