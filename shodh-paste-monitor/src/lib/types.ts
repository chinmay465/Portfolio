export type Mode = 'any' | 'all'

export interface MatchRecord {
  id: string
  source: string
  title: string
  url: string | null
  matchedKeywords: string[]
  snippet: string
  size: number
  foundAt: number
  pasteTime: number | null
}

export interface Stats {
  scanned: number
  matched: number
  startedAt: number | null
  lastPollAt: number | null
  errors: number
}

export interface MatchOptions {
  wholeWord: boolean
  caseSensitive: boolean
}

export interface SourceSpec {
  type: 'mock' | 'pastebin' | 'html'
  options?: Record<string, unknown>
}

export interface StartBody {
  keywords: string[]
  mode: Mode
  intervalMs: number
  sources: SourceSpec[]
  matchOptions: MatchOptions
}

/** The settings a running monitor reports back. */
export interface RunConfig {
  keywords: string[]
  mode: Mode
  intervalMs: number
  matchOptions: MatchOptions
}

/** The server's view of this tab's monitor, sent on connect, start and stop. */
export interface Snapshot {
  running: boolean
  stats: Stats
  config: RunConfig | null
  providers: string[]
}
