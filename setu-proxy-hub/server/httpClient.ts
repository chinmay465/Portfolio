import http from 'node:http'
import type { IncomingHttpHeaders } from 'node:http'
import tls from 'node:tls'
import { Writable, pipeline } from 'node:stream'
import zlib from 'node:zlib'
import type { ProxyAddress } from './sources.ts'
import { openTunnel } from './tunnel.ts'

export interface TunnelRequestOptions {
  method?: string
  headers?: Record<string, string>
  body?: string | Buffer
  timeoutMs?: number
  maxBytes?: number
}

/** The caller's request is malformed (e.g. an invalid header). Not the proxy's fault. */
export class InvalidRequestError extends Error {}

function checkHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    try {
      http.validateHeaderName(name)
      http.validateHeaderValue(name, value)
    } catch (err) {
      throw new InvalidRequestError(err instanceof Error ? err.message : String(err))
    }
  }
}

export interface TunnelResponse {
  status: number
  headers: IncomingHttpHeaders
  body: Buffer
}

/**
 * One HTTP request to `url`, tunnelled through `proxy` with CONNECT — for both
 * https and http targets. For https the TLS session is end-to-end with the
 * target and the certificate is verified, so the proxy only sees encrypted
 * bytes and the hostname. No redirects are followed here.
 */
export async function requestViaProxy(proxy: ProxyAddress, url: URL, opts: TunnelRequestOptions = {}): Promise<TunnelResponse> {
  const timeoutMs = opts.timeoutMs ?? 15000
  const maxBytes = opts.maxBytes ?? 5 * 1024 * 1024
  const isHttps = url.protocol === 'https:'
  const host = url.hostname.replace(/^\[|\]$/g, '')
  const port = Number(url.port) || (isHttps ? 443 : 80)
  const deadline = Date.now() + timeoutMs
  // Before any socket is opened: a bad header must not cost a tunnel.
  checkHeaders(opts.headers ?? {})

  const raw = await openTunnel(proxy, host, port, timeoutMs)
  let socket: import('node:net').Socket = raw
  if (isHttps) {
    socket = await new Promise<tls.TLSSocket>((resolve, reject) => {
      const s = tls.connect({ socket: raw, servername: host, ALPNProtocols: ['http/1.1'] })
      s.setTimeout(Math.max(1, deadline - Date.now()), () => s.destroy(new Error('TLS handshake timeout')))
      s.once('secureConnect', () => {
        s.setTimeout(0)
        resolve(s)
      })
      s.once('error', reject)
    })
  }

  return new Promise<TunnelResponse>((resolve, reject) => {
    const headers: Record<string, string> = {
      Host: url.host,
      'Accept-Encoding': 'gzip, deflate, br',
      Connection: 'close',
      ...opts.headers,
    }
    let req: http.ClientRequest
    try {
      req = http.request({
        method: opts.method ?? 'GET',
        path: `${url.pathname}${url.search}`,
        headers,
        createConnection: () => socket,
      })
    } catch (err) {
      // http.request throws synchronously on a bad method or header: free the tunnel.
      socket.destroy()
      return reject(err)
    }
    let settled = false
    const fail = (e: Error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      socket.destroy()
      req.destroy()
      reject(e)
    }
    const timer = setTimeout(() => fail(new Error('request timeout')), Math.max(1, deadline - Date.now()))
    req.once('error', fail)
    req.once('response', (res) => {
      const enc = String(res.headers['content-encoding'] ?? '').toLowerCase()
      let decoder: zlib.Gunzip | zlib.Inflate | zlib.BrotliDecompress | null = null
      if (enc === 'gzip' || enc === 'x-gzip') decoder = zlib.createGunzip()
      else if (enc === 'deflate') decoder = zlib.createInflate()
      else if (enc === 'br') decoder = zlib.createBrotliDecompress()

      const chunks: Buffer[] = []
      let size = 0
      const sink = new Writable({
        write(c: Buffer, _enc, cb) {
          size += c.length
          if (size > maxBytes) return cb(new Error(`response larger than ${maxBytes} bytes`))
          chunks.push(c)
          cb()
        },
      })
      // pipeline destroys every stage and reports an error when the source
      // closes early (connection dropped mid-body), which a bare pipe() misses.
      const done = (err?: Error | null) => {
        if (err) return fail(err)
        if (settled) return
        settled = true
        clearTimeout(timer)
        socket.destroy()
        resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks) })
      }
      if (decoder) pipeline(res, decoder, sink, done)
      else pipeline(res, sink, done)
    })
    req.end(opts.body)
  })
}

// TLS verification failures through a CONNECT tunnel mean the proxy put its own
// certificate in front of the site, i.e. it tried to read the traffic.
const INTERCEPT_CODES = new Set([
  'SELF_SIGNED_CERT_IN_CHAIN',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'UNABLE_TO_GET_ISSUER_CERT',
  'CERT_UNTRUSTED',
  'ERR_TLS_CERT_ALTNAME_INVALID',
])

export function isInterception(err: unknown): boolean {
  const code = (err as { code?: unknown } | null)?.code
  return typeof code === 'string' && INTERCEPT_CODES.has(code)
}
