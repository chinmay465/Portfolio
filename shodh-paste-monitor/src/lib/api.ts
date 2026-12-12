import type { MatchRecord, StartBody, Stats } from './types.ts'

export async function startMonitor(body: StartBody, accessToken?: string): Promise<void> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`
  const res = await fetch('/api/start', {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(err.error || 'Failed to start.')
  }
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

export async function stopMonitor(): Promise<void> {
  await fetch('/api/stop', { method: 'POST' })
}

export type StreamEvent =
  | { type: 'match'; match: MatchRecord }
  | { type: 'scan'; stats: Stats }
  | { type: 'status'; stats?: Stats; running?: boolean }
  | { type: 'provider_error'; provider: string; message: string }

export function openStream(onEvent: (e: StreamEvent) => void): EventSource {
  const es = new EventSource('/api/stream')
  es.onmessage = (ev) => {
    try {
      onEvent(JSON.parse(ev.data) as StreamEvent)
    } catch {
      /* ignore malformed frames */
    }
  }
  return es
}
