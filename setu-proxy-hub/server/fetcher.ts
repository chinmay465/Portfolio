import type { IncomingHttpHeaders } from 'node:http'
import { checkTarget, GuardError } from './guard.ts'
import type { GuardOptions } from './guard.ts'
import { InvalidRequestError, isInterception, requestViaProxy } from './httpClient.ts'
import type { ProxyPool } from './pool.ts'

export const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

export interface ProxiedFetchOptions {
  method?: 'GET' | 'POST'
  headers?: Record<string, string>
  body?: string
  /** Different proxies to try before giving up. */
  attempts?: number
  timeoutMs?: number
  maxBytes?: number
  maxRedirects?: number
  /** Keep the same proxy per key (e.g. a hostname) so a site sees one IP. */
  stickyKey?: string
  /** Proxy ids not to use (already tried by the caller). Ids used here are added to it. */
  exclude?: Set<string>
  guard: GuardOptions
}

export interface ProxiedResponse {
  status: number
  headers: IncomingHttpHeaders
  body: Buffer
  finalUrl: string
  proxy: string
  exitIp: string
  ms: number
  attempts: number
}

export class NoProxyError extends Error {}

/** Statuses that usually mean "this IP is blocked/throttled" — worth another proxy. */
const RETRY_STATUS = new Set([403, 407, 429, 502, 503, 504])

/** Headers that carry credentials (the caller's, or a proxy's). They never go to another origin. */
const CREDENTIAL_HEADER = /^(authorization|cookie|proxy-.*)$/i

/**
 * Caller headers for the next redirect hop. Credentials stay with the origin they were
 * sent to: a redirect that changes the scheme, host or port drops them. The caller keeps
 * the stripped set for every later hop, so a hop back to the first origin does not restore them.
 */
export function headersAfterRedirect(headers: Record<string, string>, from: URL, to: URL): Record<string, string> {
  if (from.origin === to.origin) return headers
  return Object.fromEntries(Object.entries(headers).filter(([name]) => !CREDENTIAL_HEADER.test(name)))
}

/**
 * Fetch a URL through the pool, rotating to a new proxy on network errors and
 * block-ish statuses. Redirects are followed manually so every hop passes the
 * guard (no sneaking from https to http, or to a private address).
 */
export async function proxiedFetch(pool: ProxyPool, rawUrl: string, opts: ProxiedFetchOptions): Promise<ProxiedResponse> {
  const attempts = opts.attempts ?? 4
  const maxRedirects = opts.maxRedirects ?? 5
  const tried = opts.exclude ?? new Set<string>()
  const triedBefore = tried.size
  let lastError: Error | null = null
  let lastResponse: ProxiedResponse | null = null

  checkTarget(rawUrl, opts.guard)

  for (let attempt = 1; attempt <= attempts; attempt++) {
    const proxy = opts.stickyKey && attempt === 1 ? pool.pickSticky(opts.stickyKey, undefined, tried) : pool.pick(tried)
    if (!proxy) break
    tried.add(proxy.id)

    const t0 = Date.now()
    try {
      let url = checkTarget(rawUrl, opts.guard)
      let method = opts.method ?? 'GET'
      let body = opts.body
      let callerHeaders = opts.headers ?? {}
      let res = null
      for (let hop = 0; ; hop++) {
        res = await requestViaProxy(proxy, url, {
          method,
          body,
          timeoutMs: opts.timeoutMs ?? 20000,
          maxBytes: opts.maxBytes,
          headers: {
            'User-Agent': BROWSER_UA,
            Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-IN,en;q=0.9',
            ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
            ...callerHeaders,
          },
        })
        const loc = res.headers.location
        if (res.status >= 300 && res.status < 400 && loc && hop < maxRedirects) {
          const next = checkTarget(new URL(loc, url).toString(), opts.guard)
          callerHeaders = headersAfterRedirect(callerHeaders, url, next)
          url = next
          if (res.status !== 307 && res.status !== 308) {
            method = 'GET'
            body = undefined
          }
          continue
        }
        break
      }

      const ms = Date.now() - t0
      lastResponse = {
        status: res.status,
        headers: res.headers,
        body: res.body,
        finalUrl: url.toString(),
        proxy: proxy.id,
        exitIp: proxy.exitIp,
        ms,
        attempts: attempt,
      }
      if (RETRY_STATUS.has(res.status)) {
        // The status came through the tunnel, so it is the target's answer (a proxy's own
        // 407 or other CONNECT refusal throws in openTunnel). Rotate, but don't evict.
        pool.reportFailure(proxy.id, false)
        continue
      }
      pool.reportSuccess(proxy.id, ms)
      if (opts.stickyKey && attempt > 1) pool.bindSticky(opts.stickyKey, proxy.id)
      return lastResponse
    } catch (err) {
      // A guard failure on a redirect is the caller's problem, not the proxy's.
      if (err instanceof GuardError) throw err
      // Same for a malformed request (bad header): no proxy is to blame, so none is charged.
      if (err instanceof InvalidRequestError) throw err
      lastError = err instanceof Error ? err : new Error(String(err))
      if (isInterception(err)) pool.ban(proxy.id)
      else pool.reportFailure(proxy.id, true)
    }
  }

  if (lastResponse) return lastResponse
  if (tried.size === triedBefore) {
    throw new NoProxyError(pool.refreshing ? 'Proxy pool is still warming up — try again in a few seconds.' : 'No working proxies in the pool. Refresh it.')
  }
  throw new Error(`All ${tried.size - triedBefore} proxies failed. Last error: ${lastError?.message ?? 'unknown'}`)
}
