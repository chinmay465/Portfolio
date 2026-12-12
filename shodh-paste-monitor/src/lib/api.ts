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

export interface Capabilities {
  /** "Route through Setu" can work on this server. */
  setu: boolean
  /** Custom HTML sources are enabled (they need the server's access token). */
  htmlSources: boolean
}

export async function getCapabilities(): Promise<Capabilities> {
  const res = await fetch('/api/capabilities')
  if (!res.ok) return { setu: false, htmlSources: false }
  const caps = (await res.json()) as Partial<Capabilities>
  return { setu: Boolean(caps.setu), htmlSources: Boolean(caps.htmlSources) }
}

export type StreamEvent =
  | { type: 'match'; match: MatchRecord }
  | { type: 'scan'; stats: Stats }
  | ({ type: 'status' } & Snapshot)
  | { type: 'provider_error'; provider: string; message: string }

export interface StreamHandlers {
  onEvent: (e: StreamEvent) => void
  /** `retrying` is true while the browser reconnects by itself, false once it has given up. */
  onDisconnect: (retrying: boolean) => void
}

/** The live feed for one session. The server sends a status snapshot first, on every (re)connect. */
export function openStream(session: string, { onEvent, onDisconnect }: StreamHandlers): EventSource {
  const es = new EventSource(`/api/stream?session=${encodeURIComponent(session)}`)
  es.onmessage = (ev) => {
    try {
      onEvent(JSON.parse(ev.data) as StreamEvent)
    } catch {
      /* ignore malformed frames */
    }
  }
  es.onerror = () => onDisconnect(es.readyState !== EventSource.CLOSED)
  return es
}
