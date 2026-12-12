// Outbound HTTP for providers: direct, or through a Setu proxy hub.
//
// Set SETU_URL (and SETU_TOKEN if your Setu requires one) and any source with
// `viaSetu: true` fetches through Setu's rotating free-proxy pool instead of
// this server's own IP. Setu's /api/fetch?format=raw returns the target's real
// status and body, so providers don't need to know the difference.
//
// Every target URL goes through assertPublicUrl first: only http(s), and the
// host must resolve to public addresses. Direct fetches check the address again
// at connect time (so a DNS answer that changes between the check and the
// connection can't slip through) and follow redirects by hand, checking each hop.

import dns from 'node:dns'
import type { LookupAddress } from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
import type { LookupFunction } from 'node:net'

export interface FetchTextResult {
  ok: boolean
  status: number
  text: string
  via: string | null
}

export type Fetcher = (url: string, init?: { headers?: Record<string, string> }) => Promise<FetchTextResult>

/** A target URL the server refuses to fetch: wrong scheme, or a non-public address. */
export class BlockedUrlError extends Error {}

/** Resolves a hostname to every address it points at. */
export type Resolve = (hostname: string) => Promise<string[]>

export const systemResolve: Resolve = async (hostname) =>
  (await dns.promises.lookup(hostname, { all: true, verbatim: true })).map((a) => a.address)

// Loopback, private, link-local, shared (CGNAT), documentation, benchmark,
// multicast and reserved ranges, plus every IPv4-mapped / IPv4-compatible /
// NAT64 IPv6 address, since those can reach the same IPv4 hosts. Two lists,
// because BlockList matches IPv4 addresses against IPv6 rules too (::/96 would
// otherwise swallow every IPv4 address).
const blockedV4 = new net.BlockList()
const blockedV6 = new net.BlockList()
for (const [prefix, bits] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  blockedV4.addSubnet(prefix, bits, 'ipv4')
}
for (const [prefix, bits] of [
  ['::', 96], // unspecified, loopback, IPv4-compatible
  ['::ffff:0:0', 96], // IPv4-mapped
  ['64:ff9b::', 96], // NAT64
  ['100::', 64], // discard
  ['2001:db8::', 32], // documentation
  ['fc00::', 7], // unique local
  ['fe80::', 10], // link-local
  ['fec0::', 10], // old site-local
  ['ff00::', 8], // multicast
] as const) {
  blockedV6.addSubnet(prefix, bits, 'ipv6')
}

/** True for any address a monitor has no business fetching. Non-IP strings count as blocked. */
export function isBlockedAddress(address: string): boolean {
  const ip = address.replace(/^\[|\]$/g, '').replace(/%.*$/, '')
  const kind = net.isIP(ip)
  if (kind === 4) return blockedV4.check(ip, 'ipv4')
  if (kind === 6) return blockedV6.check(ip, 'ipv6')
  return true
}

export interface UrlGuardOptions {
  resolve?: Resolve
  isBlocked?: (address: string) => boolean
}

/**
 * Parse `raw` and make sure it's safe to fetch from this server: http(s) only,
 * no embedded credentials, and the host (after DNS resolution) is public.
 * Throws BlockedUrlError otherwise.
 */
export async function assertPublicUrl(
  raw: string,
  { resolve = systemResolve, isBlocked = isBlockedAddress }: UrlGuardOptions = {},
): Promise<URL> {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new BlockedUrlError(`Not a valid URL: ${raw.slice(0, 200)}`)
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new BlockedUrlError(`Only http and https URLs are allowed (got ${url.protocol}).`)
  }
  if (url.username || url.password) throw new BlockedUrlError('URLs with credentials are not allowed.')
  const host = url.hostname.replace(/^\[|\]$/g, '')
  let addresses: string[]
  if (net.isIP(host)) {
    addresses = [host]
  } else {
    try {
      addresses = await resolve(host)
    } catch {
      throw new BlockedUrlError(`Could not resolve ${host}.`)
    }
  }
  if (!addresses.length || addresses.some(isBlocked)) {
    throw new BlockedUrlError(`${url.host} is a private, loopback or link-local address; only public hosts can be fetched.`)
  }
  return url
}

export function setuConfigured(env = process.env): boolean {
  return Boolean(env.SETU_URL?.trim())
}

/**
 * A DNS lookup for http(s).request that fails the connection if the name
 * resolves to a blocked address. This is the check that actually guards the
 * socket, so a rebinding DNS answer after assertPublicUrl can't get through.
 */
function guardedLookup(isBlocked: (address: string) => boolean): LookupFunction {
  return (hostname, options, callback) => {
    dns.lookup(hostname, { ...options, all: true }, (err, addresses: LookupAddress[]) => {
      if (err) return callback(err, '', 0)
      if (!addresses.length || addresses.some((a) => isBlocked(a.address))) {
        return callback(new BlockedUrlError(`${hostname} resolves to a non-public address.`), '', 0)
      }
      if (options.all) callback(null, addresses)
      else callback(null, addresses[0].address, addresses[0].family)
    })
  }
}

export interface DirectFetchOptions extends UrlGuardOptions {
  timeoutMs?: number
  maxBytes?: number
  maxRedirects?: number
}

interface Hop {
  status: number
  location?: string
  body: string
}

/**
 * Fetch from this server's own IP. Refuses non-public targets before the first
 * request, on every redirect hop and again when the socket connects, caps the
 * body size and puts one deadline on the whole request.
 */
export function createDirectFetch({
  resolve,
  isBlocked = isBlockedAddress,
  timeoutMs = 20_000,
  maxBytes = 2 * 1024 * 1024,
  maxRedirects = 5,
}: DirectFetchOptions = {}): Fetcher {
  const guard: UrlGuardOptions = { resolve, isBlocked }
  const lookup = guardedLookup(isBlocked)

  function once(url: URL, headers: Record<string, string>, signal: AbortSignal): Promise<Hop> {
    return new Promise((resolve, reject) => {
      let settled = false
      const finish = (err: Error | null, hop?: Hop) => {
        if (settled) return
        settled = true
        if (err) reject(err)
        else resolve(hop!)
      }
      const client = url.protocol === 'https:' ? https : http
      const req = client.get(url, { headers, lookup, signal }, (res) => {
        const status = res.statusCode ?? 0
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume()
          return finish(null, { status, location: res.headers.location, body: '' })
        }
        const chunks: Buffer[] = []
        let size = 0
        res.on('data', (c: Buffer) => {
          size += c.length
          if (size > maxBytes) {
            finish(new Error(`${url.host}: page larger than ${Math.round(maxBytes / 1024)} KB`))
            res.destroy()
            return
          }
          chunks.push(c)
        })
        res.on('end', () => finish(null, { status, body: Buffer.concat(chunks).toString('utf8') }))
        res.on('error', (e) => finish(e))
        res.on('close', () => finish(new Error(`${url.host}: connection closed mid-page`)))
      })
      req.on('error', (e) => finish(e))
    })
  }

  return async (raw, init) => {
    const signal = AbortSignal.timeout(timeoutMs)
    const headers = init?.headers ?? {}
    let url = await assertPublicUrl(raw, guard)
    for (let hop = 0; ; hop++) {
      let res: Hop
      try {
        res = await once(url, headers, signal)
      } catch (err) {
        if (signal.aborted) throw new Error(`${url.host}: no answer within ${Math.round(timeoutMs / 1000)}s`)
        throw err
      }
      if (res.location === undefined) {
        return { ok: res.status >= 200 && res.status < 300, status: res.status, text: res.body, via: null }
      }
      if (hop >= maxRedirects) throw new Error(`${url.host}: too many redirects`)
      url = await assertPublicUrl(new URL(res.location, url).toString(), guard)
    }
  }
}

export const directFetch: Fetcher = createDirectFetch()

/**
 * Relay through Setu. The target is checked here too, so the server's
 * SETU_TOKEN is never spent on an internal or non-http(s) URL.
 */
export function createSetuFetch(env = process.env, guard: UrlGuardOptions = {}): Fetcher {
  let base = env.SETU_URL?.trim().replace(/\/+$/, '')
  // Accept a bare host too (setu-proxy-hub.onrender.com).
  if (base && !/^https?:\/\//.test(base)) base = `https://${base}`
  if (!base) throw new Error('Route via Setu needs SETU_URL set on the Shodh server.')
  const token = env.SETU_TOKEN?.trim()
  return async (url, init) => {
    await assertPublicUrl(url, guard)
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (token) headers.Authorization = `Bearer ${token}`
    const res = await fetch(`${base}/api/fetch`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ url, format: 'raw', sticky: true, headers: init?.headers ?? {} }),
      signal: AbortSignal.timeout(60000),
    })
    const via = res.headers.get('x-setu-proxy')
    if (!via) {
      // Setu itself refused (bad token, no proxies, guard) — not a target response.
      const err = (await res.json().catch(() => ({}))) as { error?: string }
      throw new Error(`Setu: ${err.error ?? `HTTP ${res.status}`}`)
    }
    return { ok: res.ok, status: res.status, text: await res.text(), via }
  }
}

export function pickFetcher(viaSetu: boolean | undefined): Fetcher {
  return viaSetu ? createSetuFetch() : directFetch
}
