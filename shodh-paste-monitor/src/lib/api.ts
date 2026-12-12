import type { MatchRecord, Snapshot, StartBody, Stats } from './types.ts'

/**
 * A random id for this tab. The server runs one monitor per id, so other
 * visitors never see or stop this tab's keywords.
 */
export function newSessionId(): string {
  // randomUUID needs a secure context (https or localhost); getRandomValues doesn't.
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
}

async function post(path: string, body: unknown, fallback: string, accessToken?: string): Promise<Snapshot> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`
  let res: Response
  try {
    res = await fetch(path, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    })
  } catch {
    throw new Error('Can’t reach the Shodh server. Check your connection and try again.')
  }
  const data = (await res.json().catch(() => ({}))) as Snapshot & { error?: string }
  if (!res.ok) throw new Error(data.error || fallback)
  return data
}

/** `accessToken` unlocks custom HTML sources and Setu routing (the server's SHODH_TOKEN). */
export function startMonitor(session: string, body: StartBody, accessToken?: string): Promise<Snapshot> {
  return post('/api/start', { ...body, session }, 'Couldn’t start monitoring.', accessToken)
}

export function stopMonitor(session: string): Promise<Snapshot> {
  return post('/api/stop', { session }, 'Couldn’t stop monitoring.')
}

/** The server's input limits, as /api/capabilities reports them. */
export interface Limits {
  keywords: number
  keywordLength: number
  sources: number
  minIntervalMs: number
  maxIntervalMs: number
  minHtmlIntervalMs: number
}

/** Used until /api/capabilities answers, or when an older server leaves a limit out. */
export const DEFAULT_LIMITS: Limits = {
  keywords: 20,
  keywordLength: 100,
  sources: 5,
  minIntervalMs: 2_000,
  maxIntervalMs: 3_600_000,
  minHtmlIntervalMs: 30_000,
}

export interface Capabilities {
  /** "Route through Setu" can work on this server. */
  setu: boolean
  /** Custom HTML sources are enabled (they need the server's access token). */
  htmlSources: boolean
  limits: Limits
}

/** Keep only positive numbers from the server, falling back to the defaults. */
function readLimits(raw: unknown): Limits {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const out = { ...DEFAULT_LIMITS }
  for (const key of Object.keys(out) as (keyof Limits)[]) {
    const v = r[key]
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[key] = v
  }
  return out
}

export async function getCapabilities(): Promise<Capabilities> {
  const res = await fetch('/api/capabilities')
  if (!res.ok) return { setu: false, htmlSources: false, limits: DEFAULT_LIMITS }
  const data = (await res.json()) as { setu?: unknown; htmlSources?: unknown; limits?: unknown }
  return { setu: data.setu === true, htmlSources: data.htmlSources === true, limits: readLimits(data.limits) }
}

export type StreamEvent =
  | { type: 'match'; match: MatchRecord }
  | { type: 'scan'; stats: Stats }
  | ({ type: 'status' } & Snapshot)
  | { type: 'provider_error'; provider: string; message: string }

export interface StreamHandlers {
  onEvent: (e: StreamEvent) => void
  /** The connection dropped; it is being reopened. */
  onDisconnect: () => void
}

/**
 * Waits before each reopen after the browser gives up on the stream (it does
 * on an HTTP error such as a 502 while the server restarts): 2 s, 5 s, then
 * every 10 s. Back to the start once a connection opens.
 */
export const RECONNECT_DELAYS_MS = [2_000, 5_000, 10_000] as const

export interface StreamHandle {
  close(): void
}

/**
 * The live feed for one session. The server sends a status snapshot first, on
 * every (re)connect. Network blips are retried by EventSource itself; when it
 * closes for good, this opens a new one after a backoff, so the feed never
 * needs a page reload.
 */
export function openStream(session: string, { onEvent, onDisconnect }: StreamHandlers): StreamHandle {
  const url = `/api/stream?session=${encodeURIComponent(session)}`
  let es: EventSource | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let attempt = 0
  let closed = false

  const connect = () => {
    timer = null
    if (closed) return
    const current = new EventSource(url)
    es = current
    current.onopen = () => {
      attempt = 0
    }
    current.onmessage = (ev) => {
      try {
        onEvent(JSON.parse(ev.data) as StreamEvent)
      } catch {
        /* ignore malformed frames */
      }
    }
    current.onerror = () => {
      if (closed || es !== current) return
      onDisconnect()
      if (current.readyState !== EventSource.CLOSED || timer) return
      const delay = RECONNECT_DELAYS_MS[Math.min(attempt, RECONNECT_DELAYS_MS.length - 1)]
      attempt++
      timer = setTimeout(connect, delay)
    }
  }

  connect()
  return {
    close() {
      closed = true
      if (timer) clearTimeout(timer)
      es?.close()
    },
  }
}
