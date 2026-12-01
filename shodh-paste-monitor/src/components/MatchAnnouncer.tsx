import { useEffect, useRef, useState } from 'react'
import { ANNOUNCE_INTERVAL_MS, createThrottledAnnouncer, type ThrottledAnnouncer } from '../lib/announce.ts'
import type { MatchRecord } from '../lib/types.ts'

interface Props {
  matches: MatchRecord[]
  intervalMs?: number
}

/**
 * Visually hidden polite live region. As matches stream into the feed it
 * reads out a short summary ("3 new matches from mock for acme. 12 total."),
 * throttled so a busy feed doesn't talk over everything else.
 */
export default function MatchAnnouncer({ matches, intervalMs = ANNOUNCE_INTERVAL_MS }: Props) {
  const [message, setMessage] = useState('')
  const announcer = useRef<ThrottledAnnouncer | null>(null)
  const seen = useRef(0)

  useEffect(() => {
    const a = createThrottledAnnouncer(setMessage, intervalMs)
    announcer.current = a
    return () => {
      a.cancel()
      announcer.current = null
    }
  }, [intervalMs])

  useEffect(() => {
    const a = announcer.current
    if (!a) return
    // A new run clears the feed: forget what was queued for the old one.
    if (matches.length < seen.current) {
      a.cancel()
      seen.current = 0
    }
    if (matches.length > seen.current) {
      a.push(matches.slice(seen.current), matches.length)
      seen.current = matches.length
    }
  }, [matches])

  return (
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
      {message}
    </div>
  )
}
