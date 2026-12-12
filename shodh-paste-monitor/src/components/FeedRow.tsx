import { splitHighlights } from '../lib/format.ts'
import type { MatchRecord, RunConfig } from '../lib/types.ts'

interface Props {
  match: MatchRecord
  runConfig: RunConfig | null
}

/** Badge colours exist for the built-in sources; custom source names get the default. */
const KNOWN_SOURCES = new Set(['mock', 'pastebin'])

export default function FeedRow({ match, runConfig }: Props) {
  const found = new Date(match.foundAt)
  const keywords = match.matchedKeywords.length ? match.matchedKeywords : (runConfig?.keywords ?? [])
  const segments = splitHighlights(match.snippet, keywords, runConfig?.matchOptions)

  return (
    <li className="row">
      <div className="row-head">
        <span className={KNOWN_SOURCES.has(match.source) ? `src src-${match.source}` : 'src'}>{match.source}</span>
        <span className="row-title">{match.title}</span>
        <time className="row-time" dateTime={found.toISOString()}>
          {found.toLocaleTimeString()}
        </time>
      </div>
      <div className="row-head">
        {match.matchedKeywords.map((kw) => (
          <span className="kw" key={kw}>{kw}</span>
        ))}
      </div>
      <p className="snippet">
        {segments.map((seg, i) =>
          seg.hit ? <mark key={i}>{seg.text}</mark> : <span key={i}>{seg.text}</span>,
        )}
      </p>
      {match.url && (
        <a href={match.url} target="_blank" rel="noopener noreferrer">
          open<span className="sr-only"> {match.title} in a new tab</span> <span aria-hidden="true">↗</span>
        </a>
      )}
    </li>
  )
}
