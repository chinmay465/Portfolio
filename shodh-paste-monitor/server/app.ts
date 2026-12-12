import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import type { Express, NextFunction, Request, Response } from 'express'
import { Monitor } from './monitor.ts'
import type { MatchRecord, MonitorConfig, Stats } from './monitor.ts'
import { BlockedUrlError, assertPublicUrl, setuConfigured } from './net.ts'
import { buildProviders as defaultBuildProviders } from './providers/index.ts'
import type { SourceSpec } from './providers/index.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const defaultDistDir = path.join(__dirname, '..', 'dist')

export const LIMITS = {
  keywords: 20,
  keywordLength: 100,
  sources: 5,
  minIntervalMs: 2_000,
  maxIntervalMs: 60 * 60 * 1000,
} as const

/** Requests that name no session share this one, as the API always did. */
const DEFAULT_SESSION = 'default'
const SESSION_ID = /^[A-Za-z0-9_-]{8,64}$/

export interface AppOptions {
  /** Turns the source specs from /api/start into providers. Tests swap in a fake source here. */
  buildProviders?: typeof defaultBuildProviders
  /** Where the built front end lives; null serves the API only. */
  distDir?: string | null
  /** Rejects URLs the server must not fetch. Tests swap in a fake resolver here. */
  checkUrl?: (url: string) => Promise<unknown>
  /**
   * Token that unlocks html sources and Setu routing (SHODH_TOKEN by default).
   * Without one those sources are turned off, since they make this server fetch
   * arbitrary URLs and can spend its SETU_TOKEN. Pass null to turn them off.
   */
  accessToken?: string | null
  /** How long a named session lives on with no stream connected (browser tab closed). */
  reapAfterMs?: number
  /** Most sessions kept at once (each open tab is one). */
  maxSessions?: number
  /** Most monitors polling at once across all sessions. */
  maxRunning?: number
}

/** html sources and anything routed through Setu need the access token. */
function needsToken(sources: SourceSpec[]): boolean {
  return sources.some((s) => s?.type === 'html' || Boolean((s?.options as { viaSetu?: unknown } | undefined)?.viaSetu))
}

function hasToken(req: Request, token: string): boolean {
  const m = /^Bearer\s+(.+)$/i.exec(req.get('authorization') ?? '')
  if (!m) return false
  // Compare digests so the check takes the same time whatever the input.
  const digest = (v: string) => crypto.createHash('sha256').update(v).digest()
  return crypto.timingSafeEqual(digest(m[1].trim()), digest(token))
}

/** Check every html source's archive URL up front, so a bad one is a 400 instead of a feed error. */
async function checkSourceUrls(sources: SourceSpec[], checkUrl: (url: string) => Promise<unknown>): Promise<void> {
  for (const spec of sources) {
    if (spec?.type !== 'html') continue
    const opts = (spec.options ?? {}) as { archiveUrl?: unknown; baseUrl?: unknown }
    if (typeof opts.archiveUrl !== 'string') throw new BlockedUrlError('html source needs an archiveUrl.')
    await checkUrl(opts.archiveUrl)
    if (opts.baseUrl !== undefined && opts.baseUrl !== '') {
      if (typeof opts.baseUrl !== 'string') throw new BlockedUrlError('baseUrl must be a URL.')
      await checkUrl(opts.baseUrl)
    }
  }
}

interface Session {
  id: string
  monitor: Monitor
  clients: Set<Response>
  reapTimer: ReturnType<typeof setTimeout> | null
}

type StartInput = Omit<MonitorConfig, 'intervalMs'> & { intervalMs: number; sources: SourceSpec[] }

/** Validate the /api/start body. Returns an error message for the client, or the parsed settings. */
export function parseStart(body: unknown): StartInput | string {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  if (!Array.isArray(b.keywords)) return 'keywords must be a list of strings.'
  const keywords = [...new Set(b.keywords.map((k) => String(k).trim()).filter(Boolean))]
  if (!keywords.length) return 'At least one keyword is required.'
  if (keywords.length > LIMITS.keywords) return `Use at most ${LIMITS.keywords} keywords.`
  const long = keywords.find((k) => k.length > LIMITS.keywordLength)
  if (long) return `Keywords can be at most ${LIMITS.keywordLength} characters ("${long.slice(0, 20)}…" is longer).`

  let sources: SourceSpec[] = [{ type: 'mock' }]
  if (b.sources !== undefined) {
    if (!Array.isArray(b.sources)) return 'sources must be a list.'
    if (b.sources.length > LIMITS.sources) return `Use at most ${LIMITS.sources} sources.`
    if (b.sources.length) sources = b.sources as SourceSpec[]
  }

  const requested = Number(b.intervalMs)
  const intervalMs = Number.isFinite(requested) && requested > 0
    ? Math.min(LIMITS.maxIntervalMs, Math.max(LIMITS.minIntervalMs, Math.round(requested)))
    : 10_000
  const options = (b.matchOptions && typeof b.matchOptions === 'object' ? b.matchOptions : {}) as Record<string, unknown>

  return {
    keywords,
    mode: b.mode === 'all' ? 'all' : 'any',
    intervalMs,
    sources,
    matchOptions: { wholeWord: options.wholeWord === true, caseSensitive: options.caseSensitive === true },
  }
}

/**
 * The Express app: REST + SSE API plus the built front end. Kept separate from
 * index.ts so tests can run it on a random port.
 *
 * Each browser tab is its own session (a random id it sends with every call), with
 * its own monitor, so visitors never see or stop each other's keywords. A named
 * session ends shortly after its last stream disconnects, so closing the tab
 * stops the polling. Calls without a session id share one long-lived monitor,
 * which is returned as `monitor` so its owner can stop it.
 */
export function createApp({
  buildProviders = defaultBuildProviders,
  distDir = defaultDistDir,
  checkUrl = assertPublicUrl,
  accessToken = process.env.SHODH_TOKEN?.trim() || null,
  reapAfterMs = 30_000,
  maxSessions = 100,
  maxRunning = 10,
}: AppOptions = {}): { app: Express; monitor: Monitor } {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '32kb' }))

  const sessions = new Map<string, Session>()

  /** No id given: the shared session. Malformed: null. */
  function sessionIdOf(raw: unknown): string | null {
    if (raw === undefined || raw === null || raw === '') return DEFAULT_SESSION
    return typeof raw === 'string' && SESSION_ID.test(raw) ? raw : null
  }

  function createSession(id: string): Session | null {
    // The shared session doesn't count against maxSessions.
    if (id !== DEFAULT_SESSION && sessions.size - 1 >= maxSessions) return null
    const monitor = new Monitor()
    const s: Session = { id, monitor, clients: new Set(), reapTimer: null }
    const broadcast = (type: string, payload: Record<string, unknown>) => {
      const line = `data: ${JSON.stringify({ type, ...payload })}\n\n`
      for (const res of s.clients) {
        try {
          res.write(line)
        } catch {
          s.clients.delete(res)
        }
      }
    }
    monitor.on('match', (match: MatchRecord) => broadcast('match', { match }))
    monitor.on('scan', (e: { stats: Stats }) => broadcast('scan', e))
    monitor.on('status', (e: Record<string, unknown>) => broadcast('status', e))
    monitor.on('provider_error', (e: { provider: string; message: string }) => broadcast('provider_error', e))
    sessions.set(id, s)
    return s
  }

  const shared = createSession(DEFAULT_SESSION)!

  /** Stop and forget a named session once nothing has listened to it for `reapAfterMs`. */
  function scheduleReap(s: Session): void {
    if (s.id === DEFAULT_SESSION || s.clients.size || s.reapTimer) return
    s.reapTimer = setTimeout(() => {
      s.reapTimer = null
      if (s.clients.size) return
      s.monitor.stop()
      s.monitor.removeAllListeners()
      sessions.delete(s.id)
    }, reapAfterMs)
    s.reapTimer.unref()
  }

  function runningElsewhere(s: Session): number {
    let n = 0
    for (const other of sessions.values()) if (other !== s && other.monitor.running) n++
    return n
  }

  const busy = (res: Response) =>
    res.status(503).json({ error: 'This server is at capacity right now. Close other Shodh tabs or try again in a few minutes.' })

  // ---- API ----

  // Server-Sent Events stream powering the live feed.
  app.get('/api/stream', (req: Request, res: Response) => {
    const id = sessionIdOf(req.query.session)
    if (!id) return res.status(400).json({ error: 'Invalid session id.' })
    const s = sessions.get(id) ?? createSession(id)
    if (!s) return busy(res)

    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      // Stops reverse proxies from buffering the stream.
      'X-Accel-Buffering': 'no',
    })
    res.flushHeaders()
    res.write(`data: ${JSON.stringify({ type: 'status', ...s.monitor.snapshot() })}\n\n`)
    if (s.reapTimer) {
      clearTimeout(s.reapTimer)
      s.reapTimer = null
    }
    s.clients.add(res)

    const ping = setInterval(() => {
      try {
        res.write(': ping\n\n')
      } catch {
        /* ignore */
      }
    }, 20000)

    req.on('close', () => {
      clearInterval(ping)
      s.clients.delete(res)
      scheduleReap(s)
    })
  })

  app.post('/api/start', async (req: Request, res: Response) => {
    const id = sessionIdOf(req.body?.session)
    if (!id) return res.status(400).json({ error: 'Invalid session id.' })
    const input = parseStart(req.body)
    if (typeof input === 'string') return res.status(400).json({ error: input })

    if (needsToken(input.sources)) {
      if (!accessToken) {
        return res.status(403).json({
          error: 'Custom HTML sources and Setu routing are turned off on this server. Set SHODH_TOKEN to enable them.',
        })
      }
      if (!hasToken(req, accessToken)) {
        return res.status(401).json({ error: 'Custom HTML sources and Setu routing need the access token.' })
      }
    }

    try {
      await checkSourceUrls(input.sources, checkUrl)
    } catch (e) {
      if (e instanceof BlockedUrlError) return res.status(400).json({ error: e.message })
      return res.status(500).json({ error: 'Could not check the source URLs.' })
    }

    let providers
    try {
      providers = buildProviders(input.sources, { keywords: input.keywords })
    } catch (e) {
      return res.status(400).json({ error: e instanceof Error ? e.message : 'Invalid sources.' })
    }

    const s = sessions.get(id) ?? createSession(id)
    if (!s) return busy(res)
    if (!s.monitor.running && runningElsewhere(s) >= maxRunning) {
      scheduleReap(s)
      return busy(res)
    }

    s.monitor.configure({ providers, ...input })
    s.monitor.start()
    scheduleReap(s)
    return res.json({ ok: true, ...s.monitor.snapshot() })
  })

  app.post('/api/stop', (req: Request, res: Response) => {
    const id = sessionIdOf(req.body?.session)
    if (!id) return res.status(400).json({ error: 'Invalid session id.' })
    const monitor = sessions.get(id)?.monitor
    monitor?.stop()
    res.json({ ok: true, ...(monitor ?? new Monitor()).snapshot() })
  })

  app.get('/api/status', (req: Request, res: Response) => {
    const id = sessionIdOf(req.query.session)
    if (!id) return res.status(400).json({ error: 'Invalid session id.' })
    res.json((sessions.get(id)?.monitor ?? new Monitor()).snapshot())
  })

  // Lets the UI know whether "Route through Setu" can work on this server, and
  // whether custom HTML sources are enabled (they need the access token).
  app.get('/api/capabilities', (_req: Request, res: Response) => {
    res.json({ setu: setuConfigured(), htmlSources: Boolean(accessToken), limits: LIMITS })
  })

  // Malformed or oversized JSON bodies get a JSON answer the UI can show.
  app.use('/api', (err: unknown, _req: Request, res: Response, next: NextFunction) => {
    const status = (err as { status?: number }).status
    if (status === 400 || status === 413) return res.status(status).json({ error: 'The request body must be valid JSON under 32 KB.' })
    next(err)
  })

  // ---- static frontend (production build) ----
  if (distDir && fs.existsSync(distDir)) {
    app.use(express.static(distDir))
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'))
    })
  }

  return { app, monitor: shared.monitor }
}
