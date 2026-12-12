import { describe, expect, it } from 'vitest'
import { ApiError, errorText } from './api.ts'
import { ago, badge, badgeLabel } from './format.ts'

describe('deal card labels', () => {
  it('shows the discount, or what kind of deal it is', () => {
    expect(badge({ percent: 96, kind: 'price', price: 200 })).toEqual({ main: '96%', sub: 'off' })
    expect(badge({ percent: 100, kind: 'free', price: 1 })).toEqual({ main: '₹1', sub: 'deal' })
    expect(badge({ percent: null, kind: null, price: undefined })).toEqual({ main: '—', sub: 'offer' })
  })
  it('says the same in words for screen readers', () => {
    expect(badgeLabel({ percent: 90, kind: 'percent', price: undefined, upTo: true })).toBe('Up to 90% off')
    expect(badgeLabel({ percent: 75, kind: 'flat', price: undefined, upTo: false })).toBe('75% flat off')
    expect(badgeLabel({ percent: 100, kind: 'free', price: 1, upTo: false })).toBe('₹1 deal')
    expect(badgeLabel({ percent: 100, kind: 'free', price: undefined, upTo: false })).toBe('Free')
    expect(badgeLabel({ percent: null, kind: null, price: undefined, upTo: false })).toBe('No discount stated')
  })
  it('says how long ago', () => {
    const now = Date.parse('2026-11-27T06:00:00Z')
    expect(ago('2026-11-27T05:59:30Z', now)).toBe('just now')
    expect(ago('2026-11-27T05:45:00Z', now)).toBe('15 min ago')
    expect(ago('2026-11-27T03:00:00Z', now)).toBe('3 h ago')
  })
})

describe('error messages', () => {
  it('explains a sleeping server, no connection and rate limits in plain words', () => {
    expect(errorText(new ApiError(503, { error: 'Database not ready', state: 'connecting' }))).toMatch(/waking up/)
    expect(errorText(new ApiError(503))).toMatch(/waking up/)
    expect(errorText(new ApiError(502))).toMatch(/waking up/)
    expect(errorText(new ApiError(0))).toMatch(/Check your connection/)
    expect(errorText(new ApiError(429, { error: 'Too many requests' }))).toMatch(/Wait a minute/)
    expect(errorText(new ApiError(500, { error: 'Error: boom' }))).toBe('Bachat’s server had a problem: Error: boom')
    expect(errorText(new Error('Turn on alerts first.'))).toBe('Turn on alerts first.')
  })
  it('shows our own server’s reason for a 503 that isn’t a cold start', () => {
    const failed = errorText(new ApiError(503, { error: 'Database not ready', state: 'error', detail: 'ECONNREFUSED: refused' }))
    expect(failed).toBe('Bachat’s server had a problem: ECONNREFUSED: refused')
    expect(errorText(new ApiError(503, { error: 'Push alerts are not ready yet' }))).toBe('Bachat’s server had a problem: Push alerts are not ready yet')
  })
})
