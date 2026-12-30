// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { webProjects } from '../data/projects'
import { TIMEOUT_MS } from '../lib/ping'
import { usePings } from './usePings'

const list = webProjects.slice(0, 1)
const { id } = list[0]

interface Request {
  signal: AbortSignal
  answer: () => void
}
let requests: Request[]

/** Lets fake time pass and React apply whatever the pings reported. */
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

beforeEach(() => {
  vi.useFakeTimers()
  requests = []
  // Each request stays open until the test answers it or its signal aborts it.
  vi.stubGlobal('fetch', (_url: string, init: { signal: AbortSignal }) =>
    new Promise<void>((resolve, reject) => {
      requests.push({ signal: init.signal, answer: resolve })
      init.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('usePings', () => {
  it('keeps a newer result when an older ping times out late', async () => {
    const { result } = renderHook(() => usePings(list))
    await advance(30_000)
    expect(requests).toHaveLength(2)
    await act(async () => requests[1].answer())
    expect(result.current[id]?.state).toBe('online')

    await advance(TIMEOUT_MS - 30_000) // the first ping gives up
    expect(requests[0].signal.aborted).toBe(true)
    expect(result.current[id]?.state).toBe('online')
  })

  it('still reports a slow ping when nothing newer has answered', async () => {
    const { result } = renderHook(() => usePings(list))
    await advance(TIMEOUT_MS)
    expect(result.current[id]?.state).toBe('unreachable')
  })

  it('aborts open requests on unmount', async () => {
    const { unmount } = renderHook(() => usePings(list))
    await advance(30_000)
    unmount()
    await advance(0) // let the aborted requests reject
    expect(requests.map((r) => r.signal.aborted)).toEqual([true, true])
    expect(vi.getTimerCount()).toBe(0)
  })
})
