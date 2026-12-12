import type { ScanSummary, SourceStatus } from '../shared/api-types.ts'
import { normalizeSettings } from '../shared/types.ts'
import type { Deal, Settings } from '../shared/types.ts'

export type FeedDeal = Deal & { firstSeen: string }
export interface Feed {
  deals: FeedDeal[]
  sources: SourceStatus[]
  lastScan: ScanSummary | null
}

/** A failed call to Bachat's server. `status` is 0 when the server couldn't be reached at all. */
export class ApiError extends Error {
  readonly status: number
  readonly body: { error?: string; detail?: string; result?: string; state?: string }
  constructor(status: number, body: ApiError['body'] = {}) {
    super(body.detail ?? body.error ?? (status ? `HTTP ${status}` : 'Network error'))
    this.name = 'ApiError'
    this.status = status
    this.body = body
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, { ...init, headers: { 'Content-Type': 'application/json', ...init.headers } })
  } catch {
    throw new ApiError(0)
  }
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, body as ApiError['body'])
  return body as T
}

/** A sentence to show for an error from any of these calls. */
export function errorText(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 0) return 'Can’t reach Bachat’s server. Check your connection.'
    // A 503 that our own server explains (database failed for good, push alerts not set up) isn't a cold start.
    const explained = err.body.state === 'error' || (err.body.state === undefined && !!(err.body.error || err.body.detail))
    if (err.status === 503 && explained) return `Bachat’s server had a problem: ${err.message}`
    if (err.status === 503 || err.status === 502 || err.status === 504) return 'Bachat’s server is waking up. This can take up to a minute after a quiet spell.'
    if (err.status === 429) return 'Too many requests from this device. Wait a minute and try again.'
    return `Bachat’s server had a problem: ${err.message}`
  }
  return err instanceof Error ? err.message : String(err)
}

export const getFeed = () => call<Feed>('/api/deals')
export const scanNow = () => call<{ fresh: boolean; summary: ScanSummary | null }>('/api/scan', { method: 'POST' })
export const getConfig = () => call<{ publicKey: string | null; storage: string }>('/api/config')

// ---- settings and subscription, kept in this browser ----

const SETTINGS_KEY = 'bachat:settings'
const SUB_KEY = 'bachat:subscription'

export interface SubRef {
  id: string
  token: string
}

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}
function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* private mode: settings last for this visit */
  }
}

export const loadSettings = (): Settings => normalizeSettings(read(SETTINGS_KEY))
export const loadSub = (): SubRef | null => read<SubRef>(SUB_KEY)

/** Saves locally, and on the server when this browser gets alerts. */
export async function saveSettings(settings: Settings): Promise<Settings> {
  const clean = normalizeSettings(settings)
  write(SETTINGS_KEY, clean)
  const sub = loadSub()
  if (sub) {
    try {
      await call(`/api/subscriptions/${sub.id}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${sub.token}` },
        body: JSON.stringify({ settings: clean, tzOffset: new Date().getTimezoneOffset() }),
      })
    } catch (err) {
      // The server no longer knows this browser (dropped after failed pushes): alerts are off.
      if (err instanceof ApiError && err.status === 401) write(SUB_KEY, null)
      else throw err
    }
  }
  return clean
}

// ---- web push ----

export type PushState = 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on'

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent)
const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export async function pushState(): Promise<PushState> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return isIos() && !standalone() ? 'needs-install' : 'unsupported'
  }
  if (Notification.permission === 'denied') return 'denied'
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  return sub && loadSub() ? 'on' : 'off'
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4)
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

export async function enablePush(settings: Settings): Promise<void> {
  const { publicKey } = await getConfig()
  if (!publicKey) throw new Error('The server is still starting. Try again in a minute.')
  const permission = await Notification.requestPermission()
  if (permission === 'denied') throw new Error('Notifications are blocked for this site. Allow them in the browser’s site settings, then try again.')
  if (permission !== 'granted') throw new Error('Alerts need notification permission. Choose Allow when the browser asks.')
  const reg = await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  // A subscription made with another server key can't receive our pushes.
  if (sub && sub.options.applicationServerKey) {
    const current = new Uint8Array(sub.options.applicationServerKey)
    const wanted = keyBytes(publicKey)
    if (current.length !== wanted.length || current.some((b, i) => b !== wanted[i])) {
      await sub.unsubscribe()
      sub = null
    }
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) })
  const ref = await call<SubRef>('/api/subscriptions', {
    method: 'POST',
    body: JSON.stringify({ subscription: sub.toJSON(), settings: normalizeSettings(settings), tzOffset: new Date().getTimezoneOffset() }),
  })
  write(SUB_KEY, { id: ref.id, token: ref.token })
}

export async function disablePush(): Promise<void> {
  const ref = loadSub()
  const reg = await navigator.serviceWorker.getRegistration()
  await (await reg?.pushManager.getSubscription())?.unsubscribe()
  if (ref) {
    await call(`/api/subscriptions/${ref.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${ref.token}` } }).catch(() => undefined)
  }
  write(SUB_KEY, null)
}

export async function testPush(): Promise<void> {
  const ref = loadSub()
  if (!ref) throw new Error('Turn on alerts first.')
  try {
    await call(`/api/subscriptions/${ref.id}/test`, { method: 'POST', headers: { Authorization: `Bearer ${ref.token}` } })
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.body.result === 'gone')) {
      write(SUB_KEY, null)
      throw new Error('This browser’s alert subscription has expired. Turn alerts on again.')
    }
    if (err instanceof ApiError && err.body.result === 'error') throw new Error('The browser’s push service didn’t take the test alert. Try again in a minute.')
    throw err
  }
}
