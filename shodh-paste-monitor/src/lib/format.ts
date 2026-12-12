import type { MatchOptions } from './types.ts'

/** Format a millisecond duration as HH:MM:SS. */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const hh = String(Math.floor(total / 3600)).padStart(2, '0')
  const mm = String(Math.floor((total % 3600) / 60)).padStart(2, '0')
  const ss = String(total % 60).padStart(2, '0')
  return `${hh}:${mm}:${ss}`
}

export interface Segment {
  text: string
  hit: boolean
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const WORD_CHAR = /[\p{L}\p{M}\p{N}_]/u

/** Same rule as keywordSource in server/matcher.ts: whole word only guards edges that are word characters. */
function termSource(term: string, wholeWord: boolean): string {
  const body = escapeRegExp(term)
  if (!wholeWord) return body
  const chars = Array.from(term)
  const before = WORD_CHAR.test(chars[0] ?? '') ? '(?<![\\p{L}\\p{M}\\p{N}_])' : ''
  const after = WORD_CHAR.test(chars.at(-1) ?? '') ? '(?![\\p{L}\\p{M}\\p{N}_])' : ''
  return `${before}${body}${after}`
}

/**
 * Split `text` into segments, marking the parts that match a keyword so the
 * feed can highlight them. Follows the server's matching rules: case-insensitive
 * unless `caseSensitive`, and `wholeWord` skips hits inside longer words.
 */
export function splitHighlights(text: string, keywords: string[], { wholeWord = false, caseSensitive = false }: Partial<MatchOptions> = {}): Segment[] {
  const terms = [...new Set(keywords.map((k) => k.trim()).filter(Boolean))]
  if (!terms.length || !text) return [{ text, hit: false }]
  // Longest first, so "acme corp" wins over "acme" where both fit.
  const alternatives = terms.sort((a, b) => b.length - a.length).map((t) => termSource(t, wholeWord))
  const re = new RegExp(`(${alternatives.join('|')})`, caseSensitive ? 'gu' : 'giu')
  // With one capture group, split puts the matches at the odd indexes.
  return text
    .split(re)
    .map((part, i) => ({ text: part, hit: i % 2 === 1 }))
    .filter((seg) => seg.text !== '')
}
