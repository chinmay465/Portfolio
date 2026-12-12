import { describe, expect, it } from 'vitest'
import { makeSnippet, matchKeywords, qualifies } from './matcher.ts'

describe('matchKeywords', () => {
  const content = 'acme release notes for acmecorp billing'

  it('returns every keyword that appears, not just the first', () => {
    expect(matchKeywords(content, ['acme', 'billing', 'missing'])).toEqual(['acme', 'billing'])
  })

  it('is case-insensitive by default', () => {
    expect(matchKeywords('ACME Corp', ['acme'])).toEqual(['acme'])
  })

  it('respects caseSensitive', () => {
    expect(matchKeywords('ACME Corp', ['acme'], { caseSensitive: true })).toEqual([])
  })

  it('wholeWord does not match inside a larger word', () => {
    expect(matchKeywords('acmecorp', ['acme'], { wholeWord: true })).toEqual([])
    expect(matchKeywords('acme corp', ['acme'], { wholeWord: true })).toEqual(['acme'])
  })
})

describe('qualifies', () => {
  it('any mode needs one hit', () => {
    expect(qualifies(['acme'], 2, 'any')).toBe(true)
    expect(qualifies([], 2, 'any')).toBe(false)
  })

  it('all mode needs every keyword', () => {
    expect(qualifies(['acme'], 2, 'all')).toBe(false)
    expect(qualifies(['acme', 'billing'], 2, 'all')).toBe(true)
  })
})

describe('makeSnippet', () => {
  it('centres on the first matched keyword', () => {
    const snip = makeSnippet('acme release notes for acmecorp billing', ['billing'])
    expect(snip).toContain('billing')
  })

  it('returns empty string for empty content', () => {
    expect(makeSnippet('', ['x'])).toBe('')
  })
})

describe('whole word beyond ASCII letters', () => {
  it('handles keywords that start or end with punctuation', () => {
    expect(matchKeywords('we use c++ here', ['c++'], { wholeWord: true })).toEqual(['c++'])
    expect(matchKeywords('mail ops@acme.com today', ['@acme.com'], { wholeWord: true })).toEqual(['@acme.com'])
    expect(matchKeywords('mail ops@acme.community', ['@acme.com'], { wholeWord: true })).toEqual([])
  })

  it('treats letters in any script as word characters', () => {
    expect(matchKeywords('आज शोध सुरू', ['शोध'], { wholeWord: true })).toEqual(['शोध'])
    expect(matchKeywords('संशोधन', ['शोध'], { wholeWord: true })).toEqual([])
    // A vowel sign (combining mark) after the keyword makes it part of a longer word.
    expect(matchKeywords('शोधार्थी', ['शोध'], { wholeWord: true })).toEqual([])
    expect(matchKeywords('naïveacme', ['acme'], { wholeWord: true })).toEqual([])
  })

  it('treats regex characters in keywords literally', () => {
    expect(matchKeywords('price is $5.00 (net)', ['$5.00', '(net)'])).toEqual(['$5.00', '(net)'])
    expect(matchKeywords('price is $5x00', ['$5.00'])).toEqual([])
  })
})

describe('makeSnippet follows the match options', () => {
  const filler = 'x '.repeat(100)
  it('centres on the whole-word hit, not an earlier partial one', () => {
    const snip = makeSnippet(`acmecorp ${filler} the acme team`, ['acme'], { wholeWord: true }, 10)
    expect(snip).toContain('the acme team')
    expect(snip).not.toContain('acmecorp')
  })

  it('centres on the exact-case hit when case sensitive', () => {
    const snip = makeSnippet(`acme ${filler} Acme Corp`, ['Acme'], { caseSensitive: true }, 10)
    expect(snip).toContain('Acme Corp')
  })
})
