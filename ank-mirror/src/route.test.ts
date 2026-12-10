import { describe, expect, it } from 'vitest'
import { parseRoute, readerPath, sameEdition } from './route'

describe('routes', () => {
  it('reads the home page and anything unknown as home', () => {
    expect(parseRoute('/')).toEqual({ kind: 'home' })
    expect(parseRoute('/read/sakal/pune')).toEqual({ kind: 'home' })
    expect(parseRoute('/read/sakal/pune/Main/10-12-2026')).toEqual({ kind: 'home' })
    expect(parseRoute('/read/%E0%A4/pune/Main/2026-12-10')).toEqual({ kind: 'home' })
  })

  it('round-trips an edition through its address', () => {
    const e = { paper: 'sakal', city: 'pune', edition: 'Pune-Today', date: '2026-12-10' }
    expect(readerPath(e)).toBe('/read/sakal/pune/Pune-Today/2026-12-10')
    expect(parseRoute(readerPath(e))).toEqual({ kind: 'reader', ...e })
    expect(parseRoute(`${readerPath(e)}/`)).toEqual({ kind: 'reader', ...e })
  })

  it('compares editions', () => {
    const e = { paper: 'sakal', city: 'pune', edition: 'Main', date: '2026-12-10' }
    expect(sameEdition(e, { ...e })).toBe(true)
    expect(sameEdition(e, { ...e, date: '2026-12-09' })).toBe(false)
  })
})
