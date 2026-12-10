import { describe, expect, it } from 'vitest'
import { issueToken, LoginLimiter, passwordMatches, readCookie, verifyToken } from './auth.ts'

describe('auth', () => {
  it('signs and checks session tokens', () => {
    const t = issueToken('s3cret', 1000)
    expect(verifyToken(t, 's3cret', 2000)).toBe(true)
    expect(verifyToken(t, 'other', 2000)).toBe(false)
    expect(verifyToken(t.replace(/^\d+/, '9999999999999'), 's3cret', 2000)).toBe(false)
    expect(verifyToken(t, 's3cret', 1000 + 8 * 24 * 3600 * 1000)).toBe(false)
  })
  it('never accepts an empty configured password', () => {
    expect(passwordMatches('', '')).toBe(false)
    expect(passwordMatches('a', 'a')).toBe(true)
  })
  it('reads cookies and limits sign-in tries', () => {
    expect(readCookie('a=1; ank_session=x.y', 'ank_session')).toBe('x.y')
    const l = new LoginLimiter(2)
    l.fail('ip', 0)
    l.fail('ip', 1)
    expect(l.blocked('ip', 2)).toBe(true)
  })
})
