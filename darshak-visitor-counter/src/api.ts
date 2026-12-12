export interface Ranked {
  label: string
  visitors: number
}

export interface Stats {
  storage: 'postgres' | 'pglite'
  total: number
  today: number
  last7: number
  last30: number
  activeToday: number
  returning: number
  days: number
  daily: { date: string; visitors: number }[]
  pages: Ranked[]
  referrers: Ranked[]
  devices: Ranked[]
}

export class Unauthorized extends Error {}

/** fetch() itself failed: the server didn't answer at all (asleep, restarting or offline). */
export class NetworkError extends Error {}

/** fetch(), with a failure to connect turned into a NetworkError. */
async function request(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init)
  } catch (err) {
    throw new NetworkError(err instanceof Error ? err.message : String(err))
  }
}

const TOKEN_KEY = 'darshak:token'

export function savedToken(): string {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? ''
  } catch {
    return ''
  }
}

export function saveToken(token: string): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* private mode: the token just isn't remembered */
  }
}

export async function needsToken(): Promise<boolean> {
  const res = await request('./api/config')
  // A proxy error while the server wakes up isn't a request for a token.
  if (!res.ok) throw new Error(`The Darshak server isn't answering yet (HTTP ${res.status}). Try again in a minute.`)
  return ((await res.json()) as { needsToken: boolean }).needsToken
}

export async function fetchStats(days: number, token: string): Promise<Stats> {
  const res = await request(`./api/stats?days=${days}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (res.status === 401) throw new Unauthorized()
  if (res.status === 503) {
    const body = (await res.json().catch(() => ({}))) as { detail?: string }
    throw new Error(`The database isn't connected yet${body.detail ? `: ${body.detail}` : ''}. It retries on its own.`)
  }
  if (!res.ok) throw new Error(`Stats failed (${res.status})`)
  return (await res.json()) as Stats
}

const short = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** `2026-11-26` → `26 Nov`. The date is already an IST calendar day. */
export function dayLabel(date: string): string {
  return short.format(new Date(`${date}T00:00:00Z`))
}

export function percent(part: number, whole: number): string {
  return whole ? `${Math.round((part / whole) * 100)}%` : '0%'
}
