import { describe, expect, it } from 'vitest'
import { DEMO_CATALOG } from '../data/catalog.ts'
import { EMPTY_SIGNALS } from '../types.ts'
import { cleanLibrary, cleanServices, cleanSignals, isBoolean, isSource, isTheme, isTitle } from './guards.ts'
import { whole } from './storage.ts'

describe('stored value guards', () => {
  it('accept what the app itself saves', () => {
    expect(isTheme('light')).toBe(true)
    expect(isBoolean(false)).toBe(true)
    expect(cleanServices(['netflix', 'zee5'])).toEqual(['netflix', 'zee5'])
    expect(cleanServices([])).toEqual([])
    expect(isSource({ mode: 'demo' })).toBe(true)
    expect(isSource({ mode: 'tmdb', key: 'abc' })).toBe(true)
    expect(cleanSignals(EMPTY_SIGNALS)).toEqual(EMPTY_SIGNALS)
    const signals = { liked: ['demo:dark'], disliked: [], watchlist: [], watched: { 'demo:dark': 4 } }
    expect(cleanSignals(signals)).toEqual(signals)
    expect(cleanLibrary({})).toEqual({})
    const library = Object.fromEntries(DEMO_CATALOG.map((t) => [t.id, t]))
    expect(cleanLibrary(library)).toEqual(library)
  })

  it('reject a live source without a key', () => {
    expect(isSource({ mode: 'tmdb' })).toBe(false)
    expect(isSource({ mode: 'tmdb', key: '  ' })).toBe(false)
    expect(isSource({ mode: 'other' })).toBe(false)
    expect(isSource(null)).toBe(false)
  })

  it('reject other themes and non-boolean flags', () => {
    expect(isTheme('sepia')).toBe(false)
    expect(isBoolean('true')).toBe(false)
    expect(whole(isTheme)('sepia')).toBeUndefined()
    expect(whole(isTheme)('light')).toBe('light')
  })
})

describe('cleaning stored lists', () => {
  it('drops a service that no longer exists and keeps the rest, so the sidebar never looks up an unknown one', () => {
    expect(cleanServices(['netflix', 'hbo', 'zee5'])).toEqual(['netflix', 'zee5'])
    expect(cleanServices(['netflix', 42, null, 'netflix'])).toEqual(['netflix'])
    expect(cleanServices('netflix')).toBeUndefined()
    expect(cleanServices({ 0: 'netflix' })).toBeUndefined()
  })

  it('drops bad reactions and play counts, not the whole history', () => {
    expect(
      cleanSignals({
        liked: ['demo:dark', 7],
        disliked: [null],
        watchlist: ['demo:panchayat'],
        watched: { 'demo:dark': 4, 'demo:bad': '4', 'demo:zero': 0, 'demo:inf': Infinity, 'demo:ok': 1 },
      }),
    ).toEqual({
      liked: ['demo:dark'],
      disliked: [],
      watchlist: ['demo:panchayat'],
      watched: { 'demo:dark': 4, 'demo:ok': 1 },
    })
  })

  it('fills a missing or mistyped list with an empty one and keeps the others', () => {
    expect(cleanSignals({ liked: 'demo:dark', watchlist: ['demo:x'], watched: [] })).toEqual({
      ...EMPTY_SIGNALS,
      watchlist: ['demo:x'],
    })
    expect(cleanSignals([])).toBeUndefined()
    expect(cleanSignals(null)).toBeUndefined()
  })

  it('drops a library entry that is not a whole title or is filed under another id, and keeps the rest', () => {
    const [t, u, v, w] = DEMO_CATALOG
    expect(isTitle(t)).toBe(true)
    expect(
      cleanLibrary({
        [t.id]: t,
        [u.id]: { id: u.id, name: u.name },
        [v.id]: { ...v, providers: ['hbo'] },
        'demo:other': w,
      }),
    ).toEqual({ [t.id]: t })
    expect(cleanLibrary([t])).toBeUndefined()
    expect(cleanLibrary('x')).toBeUndefined()
  })
})
