import { createHmac, timingSafeEqual } from 'node:crypto'

export const COOKIE = 'ank_session'
const WEEK_MS = 7 * 24 * 60 * 60 * 1000

function sign(payload: string, secret: string) {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

/** Compares the typed password with the configured one without leaking timing. */
export function passwordMatches(typed: string, expected: string): boolean {
  if (!expected) return false
  const h = (s: string) => createHmac('sha256', 'ank-password').update(s).digest()
  return timingSafeEqual(h(typed), h(expected))
}

/** A session token: expiry time + signature. Changing ANK_PASSWORD or SESSION_SECRET signs everyone out. */
export function issueToken(secret: string, now = Date.now()): string {
  const exp = String(now + WEEK_MS)
  return `${exp}.${sign(exp, secret)}`
}

export function verifyToken(token: string | undefined, secret: string, now = Date.now()): boolean {
  if (!token || !secret) return false
  const [exp, sig] = token.split('.')
  if (!exp || !sig || !/^\d+$/.test(exp)) return false
  if (Number(exp) < now) return false
  return safeEqual(sig, sign(exp, secret))
}

export function readCookie(header: string | undefined, name: string): string | undefined {
  for (const part of (header ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return decodeURIComponent(v.join('='))
  }
  return undefined
}

/** Counts failed sign-ins per IP and blocks after `limit` in 15 minutes. */
export class LoginLimiter {
  private hits = new Map<string, number[]>()
  private limit: number
  private windowMs: number
  constructor(limit = 8, windowMs = 15 * 60 * 1000) {
    this.limit = limit
    this.windowMs = windowMs
  }
  blocked(ip: string, now = Date.now()) {
    const recent = (this.hits.get(ip) ?? []).filter((t) => now - t < this.windowMs)
    this.hits.set(ip, recent)
    return recent.length >= this.limit
  }
  fail(ip: string, now = Date.now()) {
    this.hits.set(ip, [...(this.hits.get(ip) ?? []), now])
  }
}
