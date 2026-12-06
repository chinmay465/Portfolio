import type http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from './app.ts'
import type { MatchRecord, Paste, Stats } from './monitor.ts'
import type { SourceSpec } from './providers/index.ts'
import { createFakeSource } from './testing/fakeSource.ts'
import type { FakeSource } from './testing/fakeSource.ts'

// End to end over HTTP: a fake paste source feeds the real poller, and the
// test reads the matches back off /api/stream the way the browser does.

type StreamEvent =
  | { type: 'match'; match: MatchRecord }
  | { type: 'scan'; stats: Stats }
  | { type: 'status'; running: boolean; stats: Stats }
  | { type: 'provider_error'; provider: string; message: string }

let source: FakeSource = createFakeSource()
let requestedSources: SourceSpec[] = []
let server: http.Server
let base: string

beforeAll(async () => {
  const { app } = createApp({
    distDir: null,
    buildProviders: (sources) => {
      requestedSources = sources
      return [source.provider]
    },
  })
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve())
  })
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  server.closeAllConnections()
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

/** A minimal SSE reader over fetch: parses `data:` frames, skips `: ping` comments. */
class Stream {
  events: StreamEvent[] = []
  private controller = new AbortController()
  private waiters: Array<() => void> = []

  static async open(): Promise<Stream> {
    const s = new Stream()
    const res = await fetch(`${base}/api/stream`, { signal: s.controller.signal })
    expect(res.headers.get('content-type')).toMatch(/^text\/event-stream/)
    void s.read(res.body!)
    await s.waitFor((e) => e.type === 'status')
    return s
  }

  private async read(body: ReadableStream<Uint8Array>): Promise<void> {
    const decoder = new TextDecoder()
    let buffer = ''
    try {
      for await (const chunk of body) {
        buffer += decoder.decode(chunk, { stream: true })
        let end: number
        while ((end = buffer.indexOf('\n\n')) !== -1) {
          const frame = buffer.slice(0, end)
          buffer = buffer.slice(end + 2)
          const data = frame
            .split('\n')
            .filter((l) => l.startsWith('data: '))
            .map((l) => l.slice(6))
            .join('\n')
          if (!data) continue
          this.events.push(JSON.parse(data) as StreamEvent)
          for (const wake of this.waiters.splice(0)) wake()
        }
      }
    } catch {
      /* aborted by close() */
    }
  }

  /** Resolve with the first event at or after `from` that passes `pred`. */
  async waitFor(pred: (e: StreamEvent) => boolean, from = 0, timeoutMs = 5000): Promise<StreamEvent> {
    const deadline = Date.now() + timeoutMs
    for (;;) {
      const hit = this.events.slice(from).find(pred)
      if (hit) return hit
      const left = deadline - Date.now()
      if (left <= 0) throw new Error(`No matching SSE event; got ${JSON.stringify(this.events)}`)
      await new Promise<void>((resolve) => {
        const t = setTimeout(resolve, left)
        this.waiters.push(() => {
          clearTimeout(t)
          resolve()
        })
      })
    }
  }

  matches(from = 0): MatchRecord[] {
    return this.events.slice(from).flatMap((e) => (e.type === 'match' ? [e.match] : []))
  }

  close(): void {
    this.controller.abort()
  }
}

let open: Stream[] = []

afterEach(async () => {
  await fetch(`${base}/api/stop`, { method: 'POST' })
  for (const s of open) s.close()
  open = []
})

async function post(pathname: string, body: unknown): Promise<Response> {
  return fetch(`${base}${pathname}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/**
 * Open a stream, start the monitor on `pastes`, and return every match the
 * first poll produced, as seen over SSE.
 */
async function runOnce(
  pastes: Paste[],
  body: { keywords: string[]; mode?: 'any' | 'all'; matchOptions?: { wholeWord?: boolean; caseSensitive?: boolean } },
): Promise<{ stream: Stream; matches: MatchRecord[]; stats: Stats }> {
  source = createFakeSource([pastes])
  const stream = await Stream.open()
  open.push(stream)
  const from = stream.events.length

  const res = await post('/api/start', { ...body, sources: [{ type: 'mock' }], intervalMs: 60_000 })
  expect(res.status).toBe(200)

  const scan = await stream.waitFor((e) => e.type === 'scan', from)
  return { stream, matches: stream.matches(from), stats: (scan as { stats: Stats }).stats }
}

const PASTES: Paste[] = [
  { id: 'p1', title: 'release notes', url: 'https://paste.test/p1', content: 'acme release notes for the team', timestamp: 1_700_000_000_000 },
  { id: 'p2', title: 'invoice', content: 'billing export for globex' },
  { id: 'p3', content: 'nothing to see here' },
  { id: 'p4', title: 'both', content: 'Acme billing migration plan' },
]

describe('SSE stream with a fake paste source', () => {
  it('sends a status snapshot as soon as a client connects', async () => {
    const stream = await Stream.open()
    open.push(stream)
    expect(stream.events[0]).toMatchObject({ type: 'status', running: false })
  })

  it('announces start, then streams each matching paste with the keywords it hit (any mode)', async () => {
    const { stream, matches, stats } = await runOnce(PASTES, { keywords: ['acme', 'billing'] })

    expect(requestedSources).toEqual([{ type: 'mock' }])
    expect(stream.events.some((e) => e.type === 'status' && e.running)).toBe(true)
    expect(matches.map((m) => [m.id, m.matchedKeywords])).toEqual([
      ['fake:p1', ['acme']],
      ['fake:p2', ['billing']],
      ['fake:p4', ['acme', 'billing']],
    ])
    expect(matches[0]).toMatchObject({
      source: 'fake',
      title: 'release notes',
      url: 'https://paste.test/p1',
      pasteTime: 1_700_000_000_000,
      size: PASTES[0].content!.length,
    })
    expect(matches[0].snippet).toContain('acme release notes')
    expect(matches[2].title).toBe('both')
    expect(stats).toMatchObject({ scanned: 4, matched: 3, errors: 0 })
  })

  it('only streams pastes that contain every keyword in all mode', async () => {
    const { matches, stats } = await runOnce(PASTES, { keywords: ['acme', 'billing'], mode: 'all' })

    expect(matches.map((m) => [m.id, m.matchedKeywords])).toEqual([['fake:p4', ['acme', 'billing']]])
    expect(stats).toMatchObject({ scanned: 4, matched: 1 })
  })

  it('whole word skips keywords inside larger words', async () => {
    const pastes: Paste[] = [
      { id: 'w1', content: 'acmecorp quarterly numbers' },
      { id: 'w2', content: 'call acme, corp team' },
      { id: 'w3', content: 'the tokens rotated' },
      { id: 'w4', content: 'token: abc' },
    ]
    const loose = await runOnce(pastes, { keywords: ['acme', 'token'] })
    expect(loose.matches.map((m) => m.id)).toEqual(['fake:w1', 'fake:w2', 'fake:w3', 'fake:w4'])
    await fetch(`${base}/api/stop`, { method: 'POST' })

    const whole = await runOnce(pastes, { keywords: ['acme', 'token'], matchOptions: { wholeWord: true } })
    expect(whole.matches.map((m) => [m.id, m.matchedKeywords])).toEqual([
      ['fake:w2', ['acme']],
      ['fake:w4', ['token']],
    ])
  })

  it('case sensitive only matches the exact casing, and reports keywords as configured', async () => {
    const pastes: Paste[] = [
      { id: 'c1', content: 'ACME launch' },
      { id: 'c2', content: 'Acme launch' },
      { id: 'c3', content: 'acme launch' },
    ]
    const insensitive = await runOnce(pastes, { keywords: ['Acme'] })
    expect(insensitive.matches.map((m) => [m.id, m.matchedKeywords])).toEqual([
      ['fake:c1', ['Acme']],
      ['fake:c2', ['Acme']],
      ['fake:c3', ['Acme']],
    ])
    await fetch(`${base}/api/stop`, { method: 'POST' })

    const sensitive = await runOnce(pastes, { keywords: ['Acme'], matchOptions: { caseSensitive: true } })
    expect(sensitive.matches.map((m) => m.id)).toEqual(['fake:c2'])
  })

  it('combines all mode with whole word and case sensitive', async () => {
    const pastes: Paste[] = [
      { id: 'x1', content: 'Acme Billing' },
      { id: 'x2', content: 'Acme billing' },
      { id: 'x3', content: 'AcmeCo Billing' },
      { id: 'x4', content: 'Billing for Acme.' },
    ]
    const { matches } = await runOnce(pastes, {
      keywords: ['Acme', 'Billing'],
      mode: 'all',
      matchOptions: { wholeWord: true, caseSensitive: true },
    })
    expect(matches.map((m) => [m.id, m.matchedKeywords])).toEqual([
      ['fake:x1', ['Acme', 'Billing']],
      ['fake:x4', ['Acme', 'Billing']],
    ])
  })

  it('streams new pastes from later polls and never repeats one already sent', async () => {
    source = createFakeSource([[{ id: 'n1', content: 'acme one' }]])
    source.push([
      { id: 'n1', content: 'acme one' },
      { id: 'n2', content: 'acme two' },
    ])
    const stream = await Stream.open()
    open.push(stream)
    const from = stream.events.length

    await post('/api/start', { keywords: ['acme'], intervalMs: 2000 })
    await stream.waitFor((e) => e.type === 'scan' && e.stats.scanned === 2, from)

    expect(source.polls).toBe(2)
    expect(stream.matches(from).map((m) => m.id)).toEqual(['fake:n1', 'fake:n2'])
  }, 10_000)

  it('reports a failing source as provider_error without stopping the stream', async () => {
    source = createFakeSource()
    source.provider.fetchRecent = async () => {
      throw new Error('archive returned 503')
    }
    const stream = await Stream.open()
    open.push(stream)
    const from = stream.events.length

    await post('/api/start', { keywords: ['acme'], intervalMs: 60_000 })
    const err = await stream.waitFor((e) => e.type === 'provider_error', from)
    const scan = await stream.waitFor((e) => e.type === 'scan', from)

    expect(err).toEqual({ type: 'provider_error', provider: 'fake', message: 'archive returned 503' })
    expect((scan as { stats: Stats }).stats).toMatchObject({ scanned: 0, matched: 0, errors: 1 })
  })

  it('fans matches out to every connected client', async () => {
    source = createFakeSource([[{ id: 'f1', content: 'acme everywhere' }]])
    const a = await Stream.open()
    const b = await Stream.open()
    open.push(a, b)
    const fromA = a.events.length
    const fromB = b.events.length

    await post('/api/start', { keywords: ['acme'], intervalMs: 60_000 })
    await a.waitFor((e) => e.type === 'scan', fromA)
    await b.waitFor((e) => e.type === 'scan', fromB)

    expect(a.matches(fromA).map((m) => m.id)).toEqual(['fake:f1'])
    expect(b.matches(fromB).map((m) => m.id)).toEqual(['fake:f1'])
  })
})
