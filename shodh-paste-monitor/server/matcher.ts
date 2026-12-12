// Keyword matching. Every keyword is tested against the content, so you learn
// exactly which keywords hit — not just whether "one" did.

export interface MatchOptions {
  wholeWord?: boolean
  caseSensitive?: boolean
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const WORD_CHAR = /[\p{L}\p{M}\p{N}_]/u

/**
 * Regex source for one keyword. With `wholeWord`, a keyword that starts (or
 * ends) with a word character (letter, combining mark, digit or underscore) may
 * not have another one right before (or after) it. Unlike `\b` this works in
 * any script, Devanagari included, and for keywords with punctuation at an
 * edge: `c++` matches in "c++ code" and `@acme.com` in "ops@acme.com", while
 * `acme` doesn't match inside "acmecorp". The client's highlighter
 * (src/lib/format.ts) follows the same rule.
 */
export function keywordSource(keyword: string, wholeWord: boolean): string {
  const body = escapeRegExp(keyword)
  if (!wholeWord) return body
  const chars = Array.from(keyword)
  const before = WORD_CHAR.test(chars[0] ?? '') ? '(?<![\\p{L}\\p{M}\\p{N}_])' : ''
  const after = WORD_CHAR.test(chars.at(-1) ?? '') ? '(?![\\p{L}\\p{M}\\p{N}_])' : ''
  return `${before}${body}${after}`
}

export function keywordPattern(keyword: string, { wholeWord = false, caseSensitive = false }: MatchOptions = {}): RegExp {
  return new RegExp(keywordSource(keyword, wholeWord), caseSensitive ? 'u' : 'iu')
}

/**
 * Return the subset of `keywords` that appear in `content`.
 * All keywords are always checked.
 */
export function matchKeywords(content: string, keywords: string[], options: MatchOptions = {}): string[] {
  if (!content) return []
  return keywords.filter((kw) => kw && keywordPattern(kw, options).test(content))
}

/**
 * Decide whether a paste qualifies given the mode.
 *  - "any": at least one keyword present
 *  - "all": every configured keyword present
 */
export function qualifies(found: string[], totalKeywords: number, mode: 'any' | 'all'): boolean {
  if (mode === 'all') return totalKeywords > 0 && found.length === totalKeywords
  return found.length > 0
}

/** A short excerpt around the first matched keyword, for the feed. */
export function makeSnippet(content = '', found: string[] = [], options: MatchOptions = {}, radius = 70): string {
  if (!content) return ''
  const collapse = (s: string) => s.replace(/\s+/g, ' ').trim()
  const hit = found.length ? keywordPattern(found[0], options).exec(content) : null
  if (!hit) return collapse(content.slice(0, 2 * radius))
  const start = Math.max(0, hit.index - radius)
  const end = Math.min(content.length, hit.index + hit[0].length + radius)
  return (start > 0 ? '…' : '') + collapse(content.slice(start, end)) + (end < content.length ? '…' : '')
}
