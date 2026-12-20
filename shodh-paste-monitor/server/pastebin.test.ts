import { describe, expect, it } from 'vitest'
import { createPastebinProvider, READ_MEMORY } from './providers/pastebin.ts'

const LIST = 'https://scrape.pastebin.com/api_scraping.php'
const ITEM = 'https://scrape.pastebin.com/api_scrape_item.php?i='

type Answer = { status: number; body: string } | Error

/**
 * A fake Pastebin scraping API. `keys()` is the current listing; `item(key, n)`
 * answers the n-th request (1-based) for a paste body.
 */
function fakeApi(keys: () => string[], item: (key: string, n: number) => Answer = (k) => ({ status: 200, body: `acme ${k}` })) {
  const requested: string[] = []
  const counts = new Map<string, number>()
  const signals: (AbortSignal | null | undefined)[] = []
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    requested.push(url)
    if (url.startsWith(LIST)) {
      return new Response(JSON.stringify(keys().map((key) => ({ key, title: `t-${key}`, date: '1700000000' }))))
    }
    signals.push(init?.signal)
    const key = decodeURIComponent(url.slice(ITEM.length))
    const n = (counts.get(key) ?? 0) + 1
    counts.set(key, n)
    const a = item(key, n)
    if (a instanceof Error) throw a
    return new Response(a.body, { status: a.status })
  }) as typeof fetch
  return { fetchImpl, requested, counts, signals }
}

const ids = (pastes: { id: string }[]) => pastes.map((p) => p.id)

describe('Pastebin provider', () => {
  it('makes a single request when polling an unchanged listing again', async () => {
    const api = fakeApi(() => ['a', 'b', 'c'])
    const provider = createPastebinProvider({}, api.fetchImpl)
    const first = await provider.fetchRecent()
    expect(ids(first)).toEqual(['a', 'b', 'c'])
    expect(first[0]).toMatchObject({ title: 't-a', content: 'acme a', timestamp: 1700000000_000 })
    expect(api.requested).toHaveLength(4)

    api.requested.length = 0
    expect(await provider.fetchRecent()).toEqual([])
    expect(api.requested).toHaveLength(1)
    expect(api.requested[0]).toMatch(LIST)
  })

  it('reads only new pastes, and the per-poll cap counts only those', async () => {
    let listing = ['a', 'b', 'c']
    const api = fakeApi(() => listing)
    const provider = createPastebinProvider({ maxItemsPerPoll: 2 }, api.fetchImpl)
    expect(ids(await provider.fetchRecent())).toEqual(['a', 'b'])
    expect(ids(await provider.fetchRecent())).toEqual(['c'])
    listing = ['d', 'a', 'b', 'c', 'd']
    expect(ids(await provider.fetchRecent())).toEqual(['d'])
    expect([...api.counts.values()].every((n) => n === 1)).toBe(true)
  })

  it('gives every body fetch a timeout', async () => {
    const api = fakeApi(() => ['a', 'b'])
    await createPastebinProvider({}, api.fetchImpl).fetchRecent()
    expect(api.signals).toHaveLength(2)
    for (const s of api.signals) expect(s).toBeInstanceOf(AbortSignal)
  })

  it('drops failed bodies instead of emitting them empty, retrying only transient failures', async () => {
    const api = fakeApi(
      () => ['gone', 'busy', 'down', 'flaky', 'ok'],
      (key, n) => {
        if (key === 'gone') return { status: 404, body: 'Error, we cannot find this paste.' }
        if (n === 1 && key === 'busy') return { status: 429, body: '' }
        if (n === 1 && key === 'down') return { status: 503, body: '' }
        if (n === 1 && key === 'flaky') return new Error('socket hang up')
        return { status: 200, body: `acme ${key}` }
      },
    )
    const provider = createPastebinProvider({}, api.fetchImpl)
    expect(ids(await provider.fetchRecent())).toEqual(['ok'])
    const second = await provider.fetchRecent()
    expect(ids(second)).toEqual(['busy', 'down', 'flaky'])
    expect(second.every((p) => p.content === `acme ${p.id}`)).toBe(true)
    expect(await provider.fetchRecent()).toEqual([])
    expect(api.counts.get('gone')).toBe(1)
  })

  it('forgets the oldest keys past its memory cap', async () => {
    let first = 0
    let count = 100
    const api = fakeApi(() => Array.from({ length: count }, (_, i) => `k${first + i}`))
    const provider = createPastebinProvider({ maxItemsPerPoll: 100 }, api.fetchImpl)
    const polls = Math.ceil((READ_MEMORY + 100) / 100)
    for (let i = 0; i < polls; i++, first += 100) expect(await provider.fetchRecent()).toHaveLength(100)

    first -= 1
    count = 1
    expect(await provider.fetchRecent()).toEqual([]) // newest is still remembered
    first = 0
    expect(ids(await provider.fetchRecent())).toEqual(['k0']) // oldest was forgotten, read again
  })

  it('still reports an access error from the listing', async () => {
    const fetchImpl = (async () => new Response('YOUR IP: 1.2.3.4 DOES NOT HAVE ACCESS', { status: 403 })) as unknown as typeof fetch
    await expect(createPastebinProvider({}, fetchImpl).fetchRecent()).rejects.toThrow(/not accessible/)
  })
})
