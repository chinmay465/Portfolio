import { describe, expect, it } from 'vitest'
import { DEMO_CATALOG } from '../data/catalog.ts'
import { EMPTY_SIGNALS } from '../types.ts'
import { isBoolean, isLibrary, isServices, isSignals, isSource, isTheme, isTitle } from './guards.ts'

describe('stored value guards', () => {
  it('accept what the app itself saves', () => {
    expect(isTheme('light')).toBe(true)
    expect(isBoolean(false)).toBe(true)
    expect(isServices(['netflix', 'zee5'])).toBe(true)
    expect(isServices([])).toBe(true)
    expect(isSource({ mode: 'demo' })).toBe(true)
    expect(isSource({ mode: 'tmdb', key: 'abc' })).toBe(true)
    expect(isSignals(EMPTY_SIGNALS)).toBe(true)
    expect(isSignals({ liked: ['demo:dark'], disliked: [], watchlist: [], watched: { 'demo:dark': 4 } })).toBe(true)
    expect(isLibrary({})).toBe(true)
    expect(isLibrary(Object.fromEntries(DEMO_CATALOG.map((t) => [t.id, t])))).toBe(true)
  })

  it('reject a service that does not exist, so the sidebar never looks up an unknown one', () => {
    expect(isServices(['netflix', 'hbo'])).toBe(false)
    expect(isServices('netflix')).toBe(false)
  })

  it('reject a live source without a key', () => {
    expect(isSource({ mode: 'tmdb' })).toBe(false)
    expect(isSource({ mode: 'tmdb', key: '  ' })).toBe(false)
    expect(isSource({ mode: 'other' })).toBe(false)
    expect(isSource(null)).toBe(false)
  })

  it('reject signals with a missing or mistyped list', () => {
    expect(isSignals({ liked: [], disliked: [], watchlist: [] })).toBe(false)
    expect(isSignals({ ...EMPTY_SIGNALS, liked: 'demo:dark' })).toBe(false)
    expect(isSignals({ ...EMPTY_SIGNALS, watched: { 'demo:dark': '4' } })).toBe(false)
    expect(isSignals({ ...EMPTY_SIGNALS, watched: { 'demo:dark': 0 } })).toBe(false)
    expect(isSignals([])).toBe(false)
  })

  it('reject a library entry that is not a whole title or is filed under another id', () => {
    const t = DEMO_CATALOG[0]
    expect(isTitle(t)).toBe(true)
    expect(isLibrary({ [t.id]: { id: t.id, name: t.name } })).toBe(false)
    expect(isLibrary({ [t.id]: { ...t, providers: ['hbo'] } })).toBe(false)
    expect(isLibrary({ 'demo:other': t })).toBe(false)
    expect(isLibrary([t])).toBe(false)
  })

  it('reject other themes and non-boolean flags', () => {
    expect(isTheme('sepia')).toBe(false)
    expect(isBoolean('true')).toBe(false)
  })
})
