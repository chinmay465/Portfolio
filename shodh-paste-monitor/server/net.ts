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
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'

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
    throw new BlockedUrlError(`Not a valid URL: ${raw}`)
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

const MAX_REDIRECTS = 5

/**
 * A DNS lookup for http(s).request that fails the connection if the name
 * resolves to a blocked address. This is the check that actually guards the
 * socket, so a rebinding DNS answer after assertPublicUrl can't get through.
 */
function guardedLookup(isBlocked: (address: string) => boolean): net.LookupFunction {
  return (hostname, options, callback) => {
    dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
      if (err) return callback(err, '', 0)
      const list = addresses as dns.LookupAddress[]
      if (!list.length || list.some((a) => isBlocked(a.address))) {
        return callback(new BlockedUrlError(`${hostname} resolves to a non-public address.`), '', 0)
      }
      if (options.all) return (callback as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, list)
      return callback(null, list[0].address, list[0].family)
    })
  }
}

interface RawResponse {
  status: number
  location: string | undefined
  text: string
}

function requestOnce(
  url: URL,
  headers: Record<string, string>,
  lookup: net.LookupFunction,
  signal: AbortSignal,
): Promise<RawResponse> {
  const mod = url.protocol === 'https:' ? https : http
  return new Promise((resolve, reject) => {
    const req = mod.request(url, { method: 'GET', headers, lookup, signal }, (res) => {
      const chunks: Buffer[] = []
      res.on('data', (c: Buffer) => chunks.push(c))
      res.on('end', () =>
        resolve({ status: res.statusCode ?? 0, location: res.headers.location, text: Buffer.concat(chunks).toString('utf8') }),
      )
      res.on('error', reject)
    })
    req.on('error', reject)
    req.end()
  })
}

/**
 * Fetch from this server's own IP, refusing non-public targets on the first
 * request and on every redirect hop.
 */
export function createDirectFetch(guard: UrlGuardOptions = {}): Fetcher {
  const lookup = guardedLookup(guard.isBlocked ?? isBlockedAddress)
  return async (rawUrl, init) => {
    const signal = AbortSignal.timeout(20000)
    let url = await assertPublicUrl(rawUrl, guard)
    for (let hop = 0; ; hop++) {
      const res = await requestOnce(url, init?.headers ?? {}, lookup, signal)
      const redirect = res.status >= 300 && res.status < 400 && res.location
      if (!redirect) return { ok: res.status >= 200 && res.status < 300, status: res.status, text: res.text, via: null }
      if (hop >= MAX_REDIRECTS) throw new Error(`Too many redirects fetching ${rawUrl}`)
      url = await assertPublicUrl(new URL(res.location!, url).toString(), guard)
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
