import type { MatchRecord } from './types.ts'

/** Default gap between two screen-reader announcements of new matches. */
export const ANNOUNCE_INTERVAL_MS = 5000

function uniq(items: string[]): string[] {
  return [...new Set(items)]
}

/**
 * One short sentence describing a batch of new matches, for a polite live
 * region. Includes the running total so consecutive announcements never read
 * as identical text (screen readers may skip a repeat).
 */
export function summarizeMatches(batch: MatchRecord[], total: number): string {
  if (!batch.length) return ''
  const sources = uniq(batch.map((m) => m.source))
  const keywords = uniq(batch.flatMap((m) => m.matchedKeywords))
  const head = batch.length === 1 ? '1 new match' : `${batch.length} new matches`
  const from = ` from ${sources.join(', ')}`
  const kw = keywords.length ? ` for ${keywords.join(', ')}` : ''
  return `${head}${from}${kw}. ${total} total.`
}

export interface ThrottledAnnouncer {
  /** Queue newly arrived matches; `total` is the feed's length after them. */
  push(batch: MatchRecord[], total: number): void
  /** Drop anything queued and any pending timer. */
  cancel(): void
}

/**
 * Batches matches so the live region speaks at most once per `intervalMs`.
 * The first batch after a quiet spell is announced straight away; anything
 * arriving during the cool-down is folded into one summary at its end.
 */
export function createThrottledAnnouncer(
  announce: (text: string) => void,
  intervalMs: number = ANNOUNCE_INTERVAL_MS,
): ThrottledAnnouncer {
  let pending: MatchRecord[] = []
  let total = 0
  let lastAt = -Infinity
  let timer: ReturnType<typeof setTimeout> | null = null

  function flush() {
    timer = null
    if (!pending.length) return
    announce(summarizeMatches(pending, total))
    pending = []
    lastAt = Date.now()
  }

  return {
    push(batch, newTotal) {
      if (!batch.length) return
      pending.push(...batch)
      total = newTotal
      if (timer) return
      const wait = lastAt + intervalMs - Date.now()
      if (wait <= 0) flush()
      else timer = setTimeout(flush, wait)
    },
    cancel() {
      if (timer) clearTimeout(timer)
      timer = null
      pending = []
      lastAt = -Infinity
    },
  }
}
