import { Robots } from './robots.ts'

/** Identifies the mirror honestly. No browser disguise. */
export const USER_AGENT = 'AnkPersonalReader/1.0 (private single-user reader; one run a day)'
const ROBOTS_TOKEN = 'AnkPersonalReader'

/** Raised when a site says no (robots.txt, 401/403/429, or a bot check). The run stops for that site. */
export class SiteRefused extends Error {
  readonly host: string
  constructor(host: string, reason: string) {
    super(`${host}: ${reason}`)
    this.host = host
  }
}

export interface PoliteFetchOptions {
  /** Milliseconds between requests to the same host. */
  delayMs?: number
  fetchImpl?: typeof fetch
  sleep?: (ms: number) => Promise<void>
}

const BOT_CHECK = /captcha|cf-challenge|are you a robot|verify you are human|access denied/i

/**
 * One request at a time per host, a pause between them, robots.txt checked first,
 * no retries, and any refusal is final for the rest of the run.
 */
export class PoliteClient {
  private robots = new Map<string, Promise<Robots>>()
  private lastHit = new Map<string, number>()
  private refused = new Map<string, string>()
  private delayMs: number
  private fetchImpl: typeof fetch
  private sleep: (ms: number) => Promise<void>
  requests = 0

  constructor(opts: PoliteFetchOptions = {}) {
    this.delayMs = opts.delayMs ?? 3000
    this.fetchImpl = opts.fetchImpl ?? fetch
    this.sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)))
  }

  /**
   * Fetches a page of the site itself. Checks that site's robots.txt.
   * `robotsHost` lets an image on a storage host (e.g. S3) be governed by the
   * robots.txt of the site whose page embeds it.
   */
  async get(url: string, robotsHost?: string): Promise<Response> {
    const u = new URL(url)
    if (u.protocol !== 'https:') throw new Error(`refusing non-https URL ${u.host}`)
    const ruleHost = robotsHost ?? u.host
    const refusal = this.refused.get(ruleHost)
    if (refusal) throw new SiteRefused(ruleHost, refusal)
    const robots = await this.robotsFor(ruleHost)
    const path = robotsHost ? '/' : u.pathname + u.search
    if (!robots.isAllowed(path)) {
      this.refused.set(ruleHost, 'robots.txt disallows it')
      throw new SiteRefused(ruleHost, 'robots.txt disallows it')
    }
    await this.wait(u.host)
    this.requests++
    const res = await this.fetchImpl(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: '*/*' },
      redirect: 'follow',
      signal: AbortSignal.timeout(30_000),
    })
    if (res.status === 401 || res.status === 403 || res.status === 429) {
      const reason = `answered ${res.status}`
      this.refused.set(ruleHost, reason)
      throw new SiteRefused(ruleHost, reason)
    }
    return res
  }

  /** Text of a page, refusing it if it looks like a bot check or a sign-in wall. */
  async getText(url: string): Promise<string> {
    const res = await this.get(url)
    if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`)
    const text = await res.text()
    if (BOT_CHECK.test(text.slice(0, 20_000)) && !/<img[^>]+EpaperData/i.test(text)) {
      const host = new URL(url).host
      this.refused.set(host, 'showed a bot check')
      throw new SiteRefused(host, 'showed a bot check')
    }
    return text
  }

  private robotsFor(host: string): Promise<Robots> {
    let cached = this.robots.get(host)
    if (!cached) {
      cached = this.loadRobots(host)
      this.robots.set(host, cached)
    }
    return cached
  }

  private async loadRobots(host: string): Promise<Robots> {
    await this.wait(host)
    this.requests++
    try {
      const res = await this.fetchImpl(`https://${host}/robots.txt`, {
        headers: { 'User-Agent': USER_AGENT },
        redirect: 'manual',
        signal: AbortSignal.timeout(20_000),
      })
      // 401/403 on robots.txt: treat the whole site as off limits (RFC 9309).
      if (res.status === 401 || res.status === 403) return Robots.denyAll()
      // Missing robots.txt (4xx) or a redirect to an HTML page: no rules.
      if (!res.ok) return Robots.allowAll()
      const type = res.headers.get('content-type') ?? ''
      if (!type.includes('text/plain')) return Robots.allowAll()
      return Robots.parse(await res.text(), ROBOTS_TOKEN)
    } catch {
      // Unreachable robots.txt: be cautious and skip the site this run.
      return Robots.denyAll()
    }
  }

  private async wait(host: string) {
    const last = this.lastHit.get(host)
    if (last !== undefined) {
      const gap = Date.now() - last
      if (gap < this.delayMs) await this.sleep(this.delayMs - gap)
    }
    this.lastHit.set(host, Date.now())
  }
}
