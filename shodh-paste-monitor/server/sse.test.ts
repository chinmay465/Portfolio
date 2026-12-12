import type http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { createApp, parseStart } from './app.ts'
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
  /** The server ended the stream. */
  ended = false
  private controller = new AbortController()
  private waiters: Array<() => void> = []

  static async open(session?: string, at = base): Promise<Stream> {
    const s = new Stream()
    const query = session ? `?session=${session}` : ''
    const res = await fetch(`${at}/api/stream${query}`, { signal: s.controller.signal })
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
      this.ended = true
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

async function post(pathname: string, body: unknown, at = base): Promise<Response> {
  return fetch(`${at}${pathname}`, {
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

describe('/api/start validation', () => {
  it.each([
    [{ keywords: 'acme' }, /list of strings/],
    [{ keywords: [{ toString: 'acme' }] }, /list of strings/],
    [{ keywords: ['acme', 42] }, /list of strings/],
    [{ keywords: ['  '] }, /At least one keyword/],
    [{ keywords: Array.from({ length: 21 }, (_, i) => `k${i}`) }, /at most 20 keywords/],
    [{ keywords: ['x'.repeat(101)] }, /at most 100 characters/],
    [{ keywords: ['acme'], sources: Array.from({ length: 6 }, () => ({ type: 'mock' })) }, /at most 5 sources/],
    [{ keywords: ['acme'], session: 'bad id!' }, /Invalid session id/],
  ])('rejects %j', async (body, message) => {
    const res = await post('/api/start', body)
    expect(res.status).toBe(400)
    expect(((await res.json()) as { error: string }).error).toMatch(message)
  })

  it('answers malformed JSON with a JSON error', async () => {
    const res = await fetch(`${base}/api/start`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{nope' })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'The request body must be valid JSON under 32 KB.' })
  })

  it('clamps the poll interval', async () => {
    source = createFakeSource()
    const fast = (await (await post('/api/start', { keywords: ['acme'], intervalMs: 5 })).json()) as { config: { intervalMs: number } }
    expect(fast.config.intervalMs).toBe(2000)
    const slow = (await (await post('/api/start', { keywords: ['acme'], intervalMs: 1e12 })).json()) as { config: { intervalMs: number } }
    expect(slow.config.intervalMs).toBe(3_600_000)
  })

  // Checked on parseStart directly: through /api/start an html source also needs
  // the access token and a public URL, which start.test.ts covers.
  it('polls a custom HTML source no faster than every 30 seconds', () => {
    const html = { type: 'html', options: { name: 'site', archiveUrl: 'https://paste.test/', linkSelector: 'a' } }
    expect(parseStart({ keywords: ['acme'], intervalMs: 5000, sources: [{ type: 'mock' }, html] })).toMatchObject({ intervalMs: 30_000 })
    expect(parseStart({ keywords: ['acme'], sources: [html] })).toMatchObject({ intervalMs: 30_000 })
    expect(parseStart({ keywords: ['acme'], intervalMs: 5000 })).toMatchObject({ intervalMs: 5000 })
  })

  it('reports its limits on /api/capabilities', async () => {
    const caps = (await (await fetch(`${base}/api/capabilities`)).json()) as { limits: Record<string, number> }
    expect(caps.limits).toMatchObject({ keywords: 20, minIntervalMs: 2000, minHtmlIntervalMs: 30_000, htmlItemsPerPollViaSetu: 10 })
  })
})

describe('sessions', () => {
  let app2: http.Server
  let base2: string
  const sources = new Map<string, FakeSource>()
  // Streams for tabs A and B stay open across these tests, so neither gets reaped.
  const tabs: Stream[] = []

  beforeAll(async () => {
    const { app } = createApp({
      distDir: null,
      reapAfterMs: 150,
      maxRunning: 2,
      // Each session's first keyword names its fake source, so tests can feed them separately.
      buildProviders: (_specs, { keywords }) => {
        const src = createFakeSource([], keywords[0])
        sources.set(keywords[0], src)
        return [src.provider]
      },
    })
    await new Promise<void>((resolve) => {
      app2 = app.listen(0, '127.0.0.1', () => resolve())
    })
    base2 = `http://127.0.0.1:${(app2.address() as AddressInfo).port}`
  })

  afterAll(async () => {
    for (const id of ['tab-aaaaaaaa', 'tab-bbbbbbbb', 'tab-cccccccc']) await post('/api/stop', { session: id }, base2)
    for (const t of tabs) t.close()
    app2.closeAllConnections()
    await new Promise<void>((resolve) => app2.close(() => resolve()))
  })

  it('keeps each tab’s keywords, matches and stop button to itself', async () => {
    const a = await Stream.open('tab-aaaaaaaa', base2)
    const b = await Stream.open('tab-bbbbbbbb', base2)
    tabs.push(a, b)

    await post('/api/start', { session: 'tab-aaaaaaaa', keywords: ['alpha'], intervalMs: 60_000 }, base2)
    await post('/api/start', { session: 'tab-bbbbbbbb', keywords: ['bravo'], intervalMs: 60_000 }, base2)
    await a.waitFor((e) => e.type === 'scan')
    await b.waitFor((e) => e.type === 'scan')

    // B's status never reaches A, so A never learns B's keywords.
    const seenByA = a.events.flatMap((e) => (e.type === 'status' ? [JSON.stringify(e)] : []))
    expect(seenByA.some((t) => t.includes('bravo'))).toBe(false)

    // Stopping A leaves B running.
    const stopped = (await (await post('/api/stop', { session: 'tab-aaaaaaaa' }, base2)).json()) as { running: boolean }
    expect(stopped.running).toBe(false)
    const status = (await (await fetch(`${base2}/api/status?session=tab-bbbbbbbb`)).json()) as { running: boolean; config: { keywords: string[] } }
    expect(status).toMatchObject({ running: true, config: { keywords: ['bravo'] } })
  })

  it('caps how many monitors run at once', async () => {
    // tab-bbbbbbbb is still running from the test above; one more fits, a third doesn't.
    expect((await post('/api/start', { session: 'tab-aaaaaaaa', keywords: ['alpha'], intervalMs: 60_000 }, base2)).status).toBe(200)
    const third = await post('/api/start', { session: 'tab-cccccccc', keywords: ['charlie'], intervalMs: 60_000 }, base2)
    expect(third.status).toBe(503)
    expect(((await third.json()) as { error: string }).error).toMatch(/capacity/)
    // A tab that's already running can always restart with new settings.
    expect((await post('/api/start', { session: 'tab-bbbbbbbb', keywords: ['bravo2'], intervalMs: 60_000 }, base2)).status).toBe(200)
  })

  it('stops a tab’s monitor once its stream has been gone a while', async () => {
    const s = await Stream.open('tab-cccccccc', base2)
    await post('/api/stop', { session: 'tab-aaaaaaaa' }, base2)
    await post('/api/start', { session: 'tab-cccccccc', keywords: ['charlie'], intervalMs: 20 }, base2)
    await s.waitFor((e) => e.type === 'scan')
    s.close()

    await new Promise((r) => setTimeout(r, 400))
    const polls = sources.get('charlie')!.polls
    await new Promise((r) => setTimeout(r, 100))
    expect(sources.get('charlie')!.polls).toBe(polls) // no more polling
    const status = (await (await fetch(`${base2}/api/status?session=tab-cccccccc`)).json()) as { running: boolean }
    expect(status.running).toBe(false)
  })
})

describe('a full server', () => {
  let app3: http.Server
  let base3: string
  const streams: Stream[] = []
  const ids = ['full-oldwatch', 'full-unwatched', 'full-running', 'full-new-one', 'full-new-two', 'full-new-three']
  const [oldWatched, unwatched, running, newOne, newTwo, newThree] = ids

  beforeAll(async () => {
    const { app } = createApp({
      distDir: null,
      maxSessions: 3,
      reapAfterMs: 60_000,
      buildProviders: () => [createFakeSource().provider],
    })
    await new Promise<void>((resolve) => {
      app3 = app.listen(0, '127.0.0.1', () => resolve())
    })
    base3 = `http://127.0.0.1:${(app3.address() as AddressInfo).port}`
  })

  afterAll(async () => {
    for (const id of ids) await post('/api/stop', { session: id }, base3)
    for (const t of streams) t.close()
    app3.closeAllConnections()
    await new Promise<void>((resolve) => app3.close(() => resolve()))
  })

  const openTab = async (id: string) => {
    const s = await Stream.open(id, base3)
    streams.push(s)
    return s
  }
  const start = (id: string) => post('/api/start', { session: id, keywords: ['acme'], intervalMs: 60_000 }, base3)

  it('makes room by evicting idle sessions, never a running one', async () => {
    const watchedTab = await openTab(oldWatched)
    const goneTab = await openTab(unwatched)
    goneTab.close() // tab closed; the session waits to be reaped
    await openTab(running)
    expect((await start(running)).status).toBe(200)
    await new Promise((r) => setTimeout(r, 100))

    // Full. The idle session nobody watches goes first, even though another is older.
    const tabOne = await openTab(newOne)
    expect(watchedTab.ended).toBe(false)

    // Next the least recently used idle one, whose open stream is ended (its tab reconnects).
    await openTab(newTwo)
    await new Promise((r) => setTimeout(r, 100))
    expect(watchedTab.ended).toBe(true)
    expect(tabOne.ended).toBe(false)

    // Once every session is monitoring there is nothing to evict.
    expect((await start(newOne)).status).toBe(200)
    expect((await start(newTwo)).status).toBe(200)
    const refused = await fetch(`${base3}/api/stream?session=${newThree}`)
    expect(refused.status).toBe(503)
    expect(((await refused.json()) as { error: string }).error).toMatch(/capacity/)
    const status = (await (await fetch(`${base3}/api/status?session=${running}`)).json()) as { running: boolean }
    expect(status.running).toBe(true)
  })
})
