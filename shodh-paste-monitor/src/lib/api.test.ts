import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_LIMITS, getCapabilities, openStream } from './api.ts'

/** Just enough of EventSource to drive openStream: tests call open(), fail() and give up(). */
class FakeEventSource {
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static readonly CLOSED = 2
  static all: FakeEventSource[] = []

  readyState = FakeEventSource.CONNECTING
  onopen: (() => void) | null = null
  onmessage: ((ev: { data: string }) => void) | null = null
  onerror: (() => void) | null = null

  readonly url: string

  constructor(url: string) {
    this.url = url
    FakeEventSource.all.push(this)
  }

  open() {
    this.readyState = FakeEventSource.OPEN
    this.onopen?.()
    this.onmessage?.({ data: JSON.stringify({ type: 'status', running: false }) })
  }

  /** A network blip: the browser keeps retrying by itself. */
  fail() {
    this.readyState = FakeEventSource.CONNECTING
    this.onerror?.()
  }

  /** An HTTP error such as a 502: the browser gives up for good. */
  giveUp() {
    this.readyState = FakeEventSource.CLOSED
    this.onerror?.()
  }

  close() {
    this.readyState = FakeEventSource.CLOSED
  }
}

const latest = () => FakeEventSource.all.at(-1)!

describe('openStream', () => {
  beforeEach(() => {
    FakeEventSource.all = []
    vi.useFakeTimers()
    vi.stubGlobal('EventSource', FakeEventSource)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('reopens after the browser gives up, backing off 2 s, 5 s, then every 10 s', () => {
    const onDisconnect = vi.fn()
    openStream('tab-1', { onEvent: () => {}, onDisconnect })
    expect(latest().url).toBe('/api/stream?session=tab-1')

    const waits: number[] = []
    for (let i = 0; i < 4; i++) {
      const before = FakeEventSource.all.length
      latest().giveUp()
      let waited = 0
      while (FakeEventSource.all.length === before) {
        vi.advanceTimersByTime(1000)
        waited += 1000
      }
      waits.push(waited)
    }
    expect(waits).toEqual([2000, 5000, 10000, 10000])
    expect(onDisconnect).toHaveBeenCalledTimes(4)
  })

  it('starts the backoff over once a connection opens', () => {
    const onEvent = vi.fn()
    openStream('tab-1', { onEvent, onDisconnect: () => {} })
    latest().giveUp()
    vi.advanceTimersByTime(2000)
    latest().giveUp()
    vi.advanceTimersByTime(5000)
    latest().open()
    expect(onEvent).toHaveBeenCalledWith({ type: 'status', running: false })

    const before = FakeEventSource.all.length
    latest().giveUp()
    vi.advanceTimersByTime(2000)
    expect(FakeEventSource.all.length).toBe(before + 1)
  })

  it('leaves network blips to the browser', () => {
    const onDisconnect = vi.fn()
    openStream('tab-1', { onEvent: () => {}, onDisconnect })
    latest().fail()
    vi.advanceTimersByTime(60_000)
    expect(FakeEventSource.all).toHaveLength(1)
    expect(onDisconnect).toHaveBeenCalledTimes(1)
  })

  it('stops reconnecting once closed', () => {
    const stream = openStream('tab-1', { onEvent: () => {}, onDisconnect: () => {} })
    latest().giveUp()
    stream.close()
    vi.advanceTimersByTime(60_000)
    expect(FakeEventSource.all).toHaveLength(1)
  })
})

describe('getCapabilities', () => {
  afterEach(() => vi.unstubAllGlobals())

  const answer = (body: unknown, ok = true) =>
    vi.stubGlobal('fetch', async () => ({ ok, json: async () => body }))

  it('reads the server limits and switches', async () => {
    answer({ setu: true, htmlSources: true, limits: { ...DEFAULT_LIMITS, keywords: 7, minHtmlIntervalMs: 45_000 } })
    expect(await getCapabilities()).toEqual({
      setu: true,
      htmlSources: true,
      limits: { ...DEFAULT_LIMITS, keywords: 7, minHtmlIntervalMs: 45_000 },
    })
  })

  it('falls back to the defaults for missing or odd values', async () => {
    answer({ setu: 'yes', htmlSources: 1, limits: { keywords: 'many', minIntervalMs: -1 } })
    expect(await getCapabilities()).toEqual({ setu: false, htmlSources: false, limits: DEFAULT_LIMITS })
    answer({}, false)
    expect(await getCapabilities()).toEqual({ setu: false, htmlSources: false, limits: DEFAULT_LIMITS })
  })
})
