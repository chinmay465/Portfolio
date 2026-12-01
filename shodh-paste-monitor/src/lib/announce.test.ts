import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createThrottledAnnouncer, summarizeMatches } from './announce.ts'
import type { MatchRecord } from './types.ts'

let seq = 0
function match(source: string, matchedKeywords: string[]): MatchRecord {
  seq += 1
  return {
    id: `m${seq}`,
    source,
    title: `paste ${seq}`,
    url: null,
    matchedKeywords,
    snippet: '',
    size: 0,
    foundAt: 0,
    pasteTime: null,
  }
}

describe('summarizeMatches', () => {
  it('is empty for an empty batch', () => {
    expect(summarizeMatches([], 3)).toBe('')
  })

  it('describes a single match', () => {
    expect(summarizeMatches([match('mock', ['acme'])], 1)).toBe('1 new match from mock for acme. 1 total.')
  })

  it('folds several matches into one sentence without repeats', () => {
    const batch = [match('mock', ['acme']), match('pastebin', ['acme', 'billing']), match('mock', ['billing'])]
    expect(summarizeMatches(batch, 7)).toBe('3 new matches from mock, pastebin for acme, billing. 7 total.')
  })
})

describe('createThrottledAnnouncer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('announces the first batch immediately', () => {
    const said: string[] = []
    const a = createThrottledAnnouncer((t) => said.push(t), 5000)
    a.push([match('mock', ['acme'])], 1)
    expect(said).toEqual(['1 new match from mock for acme. 1 total.'])
  })

  it('batches matches that arrive during the cool-down into one announcement', () => {
    const said: string[] = []
    const a = createThrottledAnnouncer((t) => said.push(t), 5000)
    a.push([match('mock', ['acme'])], 1)
    vi.advanceTimersByTime(1000)
    a.push([match('mock', ['acme'])], 2)
    vi.advanceTimersByTime(1000)
    a.push([match('pastebin', ['billing'])], 3)
    expect(said).toHaveLength(1)

    vi.advanceTimersByTime(3000)
    expect(said).toEqual([
      '1 new match from mock for acme. 1 total.',
      '2 new matches from mock, pastebin for acme, billing. 3 total.',
    ])
  })

  it('speaks again straight away once the interval has passed quietly', () => {
    const said: string[] = []
    const a = createThrottledAnnouncer((t) => said.push(t), 5000)
    a.push([match('mock', ['acme'])], 1)
    vi.advanceTimersByTime(6000)
    a.push([match('mock', ['acme'])], 2)
    expect(said).toHaveLength(2)
  })

  it('drops queued matches on cancel', () => {
    const said: string[] = []
    const a = createThrottledAnnouncer((t) => said.push(t), 5000)
    a.push([match('mock', ['acme'])], 1)
    a.push([match('mock', ['acme'])], 2)
    a.cancel()
    vi.advanceTimersByTime(10_000)
    expect(said).toHaveLength(1)
  })

  it('ignores empty batches', () => {
    const said: string[] = []
    const a = createThrottledAnnouncer((t) => said.push(t), 5000)
    a.push([], 0)
    expect(said).toEqual([])
  })
})
