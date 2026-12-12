import { useEffect, useRef } from 'react'
import type { MatchRecord, RunConfig } from '../lib/types.ts'
import FeedRow from './FeedRow.tsx'

interface Props {
  matches: MatchRecord[]
  runConfig: RunConfig | null
  running: boolean
}

/** Rows kept on screen. Older matches stay in memory for the CSV export. */
export const MAX_ROWS = 500

export default function Feed({ matches, runConfig, running }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const atBottom = useRef(true)

  function onScroll() {
    const el = ref.current
    if (!el) return
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
  }

  // New matches append at the bottom; keep the view pinned there unless the
  // user has scrolled up to read something.
  useEffect(() => {
    const el = ref.current
    if (el && atBottom.current) el.scrollTop = el.scrollHeight
  }, [matches])

  const hidden = Math.max(0, matches.length - MAX_ROWS)
  const shown = hidden ? matches.slice(hidden) : matches

  return (
    // Focusable so keyboard users can scroll it; matches are announced separately (MatchAnnouncer).
    <div className="feed" ref={ref} onScroll={onScroll} tabIndex={0} role="region" aria-label="Matches">
      {matches.length === 0 ? (
        <p className="empty">
          {running
            ? 'Watching… matches appear here as they’re found, newest at the bottom.'
            : 'Add keywords and press Start. Matches appear here, newest at the bottom.'}
        </p>
      ) : (
        <>
          {hidden > 0 && (
            <p className="trimmed">
              Showing the latest {MAX_ROWS.toLocaleString()} of {matches.length.toLocaleString()} matches. Export CSV has them all.
            </p>
          )}
          <ol className="rows">
            {shown.map((m) => (
              <FeedRow key={m.id} match={m} runConfig={runConfig} />
            ))}
          </ol>
        </>
      )}
    </div>
  )
}
