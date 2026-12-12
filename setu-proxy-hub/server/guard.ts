import net from 'node:net'

export interface GuardOptions {
  /** Allow plain http:// targets. Off by default: a free proxy can read and rewrite plain HTTP. */
  allowHttp: boolean
  /** Allow localhost / private-network targets. Only for tests. */
  allowPrivate: boolean
}

export const defaultGuard = (): GuardOptions => ({
  allowHttp: process.env.SETU_ALLOW_HTTP === '1',
  allowPrivate: false,
})

export class GuardError extends Error {}

const BLOCKED = 'Local/private hosts are not allowed.'
const BLOCKED_NAMES = /(^|\.)(localhost|local|internal|intranet|lan|home\.arpa)$/i

// Loopback, private networks, link-local (cloud metadata), carrier-grade NAT,
// multicast, reserved and documentation ranges. BlockList also matches
// IPv4-mapped IPv6 (::ffff:10.0.0.1) against the IPv4 rules. IPv6 ranges that
// embed or relay to an IPv4 address are blocked whole: IPv4-compatible
// (::a.b.c.d), 6to4 (2002::/16), Teredo (2001::/32) and both NAT64 prefixes.
const PRIVATE = new net.BlockList()
for (const [prefix, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) {
  PRIVATE.addSubnet(prefix, bits, 'ipv4')
}
for (const [prefix, bits] of [
  ['::', 127], ['::', 96], ['64:ff9b::', 96], ['64:ff9b:1::', 48], ['100::', 64], ['2001::', 32], ['2001:db8::', 32],
  ['2002::', 16], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8],
] as const) {
  PRIVATE.addSubnet(prefix, bits, 'ipv6')
}

/** Validate a target before sending it anywhere. Returns the parsed URL. */
export function checkTarget(raw: string, opts: GuardOptions): URL {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new GuardError('Not a valid URL.')
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new GuardError('Only http(s) URLs are supported.')
  if (url.protocol === 'http:' && !opts.allowHttp) {
    throw new GuardError('Plain http:// is blocked — free proxies can read and modify it. Use https:// (or set SETU_ALLOW_HTTP=1).')
  }
  if (url.username || url.password) throw new GuardError('URLs with credentials are not allowed.')
  checkHost(url.hostname, opts)
  return url
}

/**
 * Check a bare host (from a URL or a CONNECT line) and return it in canonical
 * form, which is what callers should dial. Numeric shorthands such as
 * `2130706433` or `0x7f.1` become dotted IPv4, so they can't slip past the
 * private-range check. Names are checked by name only: the upstream proxy
 * resolves them, never Setu itself.
 */
export function checkHost(raw: string, opts: GuardOptions): string {
  let host = raw.trim().replace(/^\[|\]$/g, '').toLowerCase()
  if (!host) throw new GuardError('Missing host.')
  // Anything that could change how the host is read (userinfo, path, zone id) is refused outright.
  if (/[\s/\\@?#%]/.test(host)) throw new GuardError('Not a valid host name.')
  if (!net.isIP(host)) {
    if (host.includes(':')) throw new GuardError('Not a valid host name.')
    try {
      host = new URL(`http://${host}`).hostname.replace(/^\[|\]$/g, '')
    } catch {
      throw new GuardError('Not a valid host name.')
    }
  }
  if (opts.allowPrivate) return host

  const kind = net.isIP(host)
  if (kind) {
    if (PRIVATE.check(host, kind === 6 ? 'ipv6' : 'ipv4')) throw new GuardError(BLOCKED)
    return host
  }
  // "localhost." is the same name as "localhost"; single-label names only resolve on a local network.
  const name = host.replace(/\.+$/, '')
  if (!name.includes('.') || BLOCKED_NAMES.test(name)) throw new GuardError(BLOCKED)
  return host
}
