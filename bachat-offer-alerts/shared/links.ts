import data from './data/platforms.json' with { type: 'json' }
import { onDomain } from './platforms.ts'

// Keep in step with android/.../core/Links.kt.

/** Short and affiliate link hosts that redirect to the store's own page. */
export const SHORTENERS: string[] = (data as { shorteners?: string[] }).shorteners ?? []

export const isShortLink = (url: string): boolean => SHORTENERS.some((d) => onDomain(url, d))

/** Only plain web addresses on public host names: no IP addresses, localhost or internal names. */
export function isPublicWebUrl(url: string): boolean {
  let u: URL
  try {
    u = new URL(url)
  } catch {
    return false
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return false
  if (u.username || u.password) return false
  const host = u.hostname.toLowerCase()
  if (!host.includes('.') || host.startsWith('[') || /^[\d.]+$/.test(host)) return false
  return !/(?:^|\.)(?:localhost|local|internal|lan|home|corp|intranet)$/.test(host)
}

export type ResolveLink = (url: string) => Promise<string | null>

/** No network: for tests and offline fixtures. */
export const noResolve: ResolveLink = async () => null

const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'

/**
 * Follows a short link's redirects (at most `maxHops`, a few seconds each) to the page it
 * lands on, without reading any page. Returns null for links that aren't short links, or
 * when no store page comes back.
 */
export function linkResolver(fetchImpl: typeof fetch = fetch, maxHops = 5, timeoutMs = 6000): ResolveLink {
  return async (url) => {
    if (!isShortLink(url)) return null
    let current = url
    for (let hop = 0; hop < maxHops; hop++) {
      if (!isPublicWebUrl(current)) return null
      let location: string | null = null
      try {
        const res = await fetchImpl(current, { method: 'GET', redirect: 'manual', headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(timeoutMs) })
        await res.body?.cancel().catch(() => {})
        if (res.status >= 300 && res.status < 400) location = res.headers.get('location')
      } catch {
        break
      }
      if (!location) break
      try {
        current = new URL(location, current).href
      } catch {
        break
      }
    }
    return current !== url && isPublicWebUrl(current) && !isShortLink(current) ? current : null
  }
}
