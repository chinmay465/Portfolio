// A target that drops the connection part-way through a compressed body must
// make requestViaProxy reject within timeoutMs instead of hanging forever.
import http from 'node:http'
import net from 'node:net'
import type { AddressInfo } from 'node:net'
import zlib from 'node:zlib'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { InvalidRequestError, requestViaProxy } from './httpClient.ts'

const port = (s: net.Server) => (s.address() as AddressInfo).port
const listen = (s: net.Server) => new Promise<void>((r) => s.listen(0, '127.0.0.1', () => r()))
const close = (s: net.Server) => new Promise<void>((r) => s.close(() => r()))

const payload = Buffer.from('hello from setu '.repeat(4000))
const encoders: Record<string, (b: Buffer) => Buffer> = {
  gzip: (b) => zlib.gzipSync(b),
  deflate: (b) => zlib.deflateSync(b),
  br: (b) => zlib.brotliCompressSync(b),
}

let target: net.Server
let proxy: http.Server

beforeAll(async () => {
  // Raw TCP target: announces a long encoded body, sends half of it, then dies.
  target = net.createServer((sock) => {
    sock.on('error', () => {})
    sock.once('data', (buf) => {
      const path = /^GET (\S+)/.exec(buf.toString('latin1'))?.[1] ?? '/'
      const enc = path.slice(1)
      const body = encoders[enc](payload)
      const half = body.subarray(0, Math.floor(body.length / 2))
      sock.write(`HTTP/1.1 200 OK\r\nContent-Encoding: ${enc}\r\nContent-Length: ${body.length}\r\n\r\n`)
      sock.write(half, () => sock.destroy())
    })
  })
  proxy = http.createServer()
  proxy.on('connect', (req: http.IncomingMessage, sock: net.Socket, head: Buffer) => {
    const [h, p] = (req.url ?? '').split(':')
    const up = net.connect(Number(p), h, () => {
      sock.write('HTTP/1.1 200 Connection Established\r\n\r\n')
      if (head.length) up.write(head)
      up.pipe(sock)
      sock.pipe(up)
    })
    up.on('error', () => sock.destroy())
    sock.on('error', () => up.destroy())
  })
  await Promise.all([listen(target), listen(proxy)])
})

afterAll(async () => {
  await Promise.all([close(target), close(proxy)])
})

describe('requestViaProxy with a truncated compressed body', () => {
  for (const enc of ['gzip', 'deflate', 'br']) {
    it(`rejects within timeoutMs when a ${enc} response is cut off`, async () => {
      const url = new URL(`http://127.0.0.1:${port(target)}/${enc}`)
      const started = Date.now()
      const outcome = await Promise.race([
        requestViaProxy({ host: '127.0.0.1', port: port(proxy) }, url, { timeoutMs: 1000 }).then(
          () => 'resolved',
          () => 'rejected',
        ),
        new Promise<string>((r) => setTimeout(() => r('hung'), 3000)),
      ])
      expect(outcome).toBe('rejected')
      expect(Date.now() - started).toBeLessThan(1500)
    }, 10000)
  }
})

describe('requestViaProxy with an invalid header', () => {
  it('rejects without opening a connection through the proxy', async () => {
    let connects = 0
    proxy.on('connect', () => connects++)
    const url = new URL(`http://127.0.0.1:${port(target)}/gzip`)
    const bad: Record<string, string>[] = [{ 'bad name': 'x' }, { 'X-Test': 'a\r\nB: c' }]
    for (const headers of bad) {
      await expect(requestViaProxy({ host: '127.0.0.1', port: port(proxy) }, url, { headers, timeoutMs: 2000 })).rejects.toBeInstanceOf(InvalidRequestError)
    }
    expect(connects).toBe(0)
  })

  it('destroys the socket when http.request throws after the tunnel is open', async () => {
    const open: net.Socket[] = []
    proxy.on('connect', (_req, sock: net.Socket) => open.push(sock))
    const url = new URL(`http://127.0.0.1:${port(target)}/gzip`)
    // An invalid method gets past the header check and makes http.request throw.
    await expect(requestViaProxy({ host: '127.0.0.1', port: port(proxy) }, url, { method: 'BAD METHOD', timeoutMs: 2000 })).rejects.toThrow()
    await new Promise((r) => setTimeout(r, 50))
    expect(open.length).toBe(1)
    expect(open.every((s) => s.destroyed)).toBe(true)
  })
})
