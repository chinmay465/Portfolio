import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import type { Express, Request, Response } from 'express'
import { Monitor } from './monitor.ts'
import type { MatchRecord, Stats } from './monitor.ts'
import { BlockedUrlError, assertPublicUrl, setuConfigured } from './net.ts'
import { buildProviders as defaultBuildProviders } from './providers/index.ts'
import type { SourceSpec } from './providers/index.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const defaultDistDir = path.join(__dirname, '..', 'dist')

interface StartRequest {
  keywords?: unknown[]
  mode?: string
  intervalMs?: number
  sources?: SourceSpec[]
  matchOptions?: { wholeWord?: boolean; caseSensitive?: boolean }
}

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
}

/** html sources and anything routed through Setu need the access token. */
function needsToken(sources: SourceSpec[]): boolean {
  return sources.some((s) => s.type === 'html' || Boolean((s.options as { viaSetu?: unknown } | undefined)?.viaSetu))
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
    if (spec.type !== 'html') continue
    const opts = (spec.options ?? {}) as { archiveUrl?: unknown; baseUrl?: unknown }
    if (typeof opts.archiveUrl !== 'string') throw new BlockedUrlError('html source needs an archiveUrl.')
    await checkUrl(opts.archiveUrl)
    if (opts.baseUrl !== undefined && opts.baseUrl !== '') {
      if (typeof opts.baseUrl !== 'string') throw new BlockedUrlError('baseUrl must be a URL.')
      await checkUrl(opts.baseUrl)
    }
  }
}

/**
 * The Express app: REST + SSE API over one Monitor, plus the built front end.
 * Kept separate from index.ts so tests can run it on a random port.
 */
export function createApp({
  buildProviders = defaultBuildProviders,
  distDir = defaultDistDir,
  checkUrl = assertPublicUrl,
  accessToken = process.env.SHODH_TOKEN?.trim() || null,
}: AppOptions = {}): { app: Express; monitor: Monitor } {
  const app = express()
  app.use(express.json())

  const monitor = new Monitor()
  const clients = new Set<Response>()

  function broadcast(type: string, payload: Record<string, unknown>): void {
    const line = `data: ${JSON.stringify({ type, ...payload })}\n\n`
    for (const res of clients) {
      try {
        res.write(line)
      } catch {
        clients.delete(res)
      }
    }
  }

  monitor.on('match', (match: MatchRecord) => broadcast('match', { match }))
  monitor.on('scan', (s: { stats: Stats }) => broadcast('scan', s))
  monitor.on('status', (s: Record<string, unknown>) => broadcast('status', s))
  monitor.on('provider_error', (e: { provider: string; message: string }) => broadcast('provider_error', e))

  // ---- API ----

  // Server-Sent Events stream powering the live feed.
  app.get('/api/stream', (req: Request, res: Response) => {
    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    })
    res.flushHeaders()
    res.write(`data: ${JSON.stringify({ type: 'status', ...monitor.snapshot() })}\n\n`)
    clients.add(res)

    const ping = setInterval(() => {
      try {
        res.write(': ping\n\n')
      } catch {
        /* ignore */
      }
    }, 20000)

    req.on('close', () => {
      clearInterval(ping)
      clients.delete(res)
    })
  })

  app.post('/api/start', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as StartRequest
    const keywords = (body.keywords ?? []).map((k) => String(k).trim()).filter(Boolean)
    if (!keywords.length) {
      return res.status(400).json({ error: 'At least one keyword is required.' })
    }

    const interval = Math.max(2000, Number(body.intervalMs) || 10000)
    const sources: SourceSpec[] = Array.isArray(body.sources) && body.sources.length ? body.sources : [{ type: 'mock' }]

    if (needsToken(sources)) {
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
      await checkSourceUrls(sources, checkUrl)
    } catch (e) {
      if (e instanceof BlockedUrlError) return res.status(400).json({ error: e.message })
      return res.status(500).json({ error: 'Could not check the source URLs.' })
    }

    let providers
    try {
      providers = buildProviders(sources, { keywords })
    } catch (e) {
      return res.status(400).json({ error: e instanceof Error ? e.message : 'Invalid sources.' })
    }

    monitor.configure({
      providers,
      keywords,
      mode: body.mode === 'all' ? 'all' : 'any',
      intervalMs: interval,
      matchOptions: {
        wholeWord: Boolean(body.matchOptions?.wholeWord),
        caseSensitive: Boolean(body.matchOptions?.caseSensitive),
      },
    })
    monitor.start()
    return res.json({ ok: true, ...monitor.snapshot() })
  })

  app.post('/api/stop', (_req: Request, res: Response) => {
    monitor.stop()
    res.json({ ok: true, ...monitor.snapshot() })
  })

  app.get('/api/status', (_req: Request, res: Response) => {
    res.json(monitor.snapshot())
  })

  // Lets the UI know whether "Route through Setu" can work on this server, and
  // whether custom HTML sources are enabled (they need the access token).
  app.get('/api/capabilities', (_req: Request, res: Response) => {
    res.json({ setu: setuConfigured(), htmlSources: Boolean(accessToken) })
  })

  // ---- static frontend (production build) ----
  if (distDir && fs.existsSync(distDir)) {
    app.use(express.static(distDir))
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'))
    })
  }

  return { app, monitor }
}
