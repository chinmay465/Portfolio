// API errors come back as JSON, never as Express's HTML page (which shows a stack
// and server paths outside production).
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from './app.ts'
import { defaultGuard } from './guard.ts'
import { ProxyPool } from './pool.ts'

const pool = new ProxyPool({ sources: [{ name: 'test', url: 'https://unused.test' }], refreshMs: 0 })
let server: http.Server
let base: string

beforeAll(async () => {
  server = createApp({ pool, guard: defaultGuard(), tunnel: null, token: null, locked: false }).listen(0, '127.0.0.1')
  await new Promise((r) => server.once('listening', r))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterAll(() => server?.close())

/** Nothing that leaks the server: no stack frames, no file paths, no Express HTML. */
function expectNoInternals(text: string) {
  expect(text).not.toMatch(/\n\s*at /)
  expect(text).not.toMatch(/<br>|&nbsp;|<pre>|<!doctype/i)
  expect(text).not.toMatch(/node_modules|\/home\/|\/root\/|[A-Za-z]:\\/)
  expect(text).not.toContain(process.cwd())
}

describe('JSON errors', () => {
  it('answers malformed JSON with 400 JSON and no stack', async () => {
    const res = await fetch(`${base}/api/fetch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"url":',
    })
    const text = await res.text()
    expect(res.status).toBe(400)
    expect(res.headers.get('content-type')).toMatch(/^application\/json/)
    expect(JSON.parse(text)).toEqual({ error: 'Request body must be valid JSON.' })
    expectNoInternals(text)
  })

  it('answers an oversized body with 413 JSON and no stack', async () => {
    const res = await fetch(`${base}/api/fetch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/', pad: 'x'.repeat(300 * 1024) }),
    })
    const text = await res.text()
    expect(res.status).toBe(413)
    expect(res.headers.get('content-type')).toMatch(/^application\/json/)
    expect(JSON.parse(text)).toEqual({ error: 'Payload Too Large' })
    expectNoInternals(text)
  })

  it("keeps the fetch route's own JSON errors unchanged", async () => {
    const res = await fetch(`${base}/api/fetch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'url is required' })
  })
})
