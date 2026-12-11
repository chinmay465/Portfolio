import type { MatchRecord } from './types.ts'

/** Column headers of the exported CSV, in order. */
export const CSV_HEADERS = ['source', 'time', 'keywords', 'url', 'title'] as const

/**
 * Quote one CSV cell (RFC 4180): wrap in double quotes when it holds a comma,
 * quote or line break, doubling any inner quotes.
 *
 * Paste titles come from strangers, so a cell that a spreadsheet would read as
 * a formula (leading =, +, -, @, tab or CR) gets a leading apostrophe and is
 * shown as plain text instead of being evaluated.
 */
export function csvCell(value: string): string {
  let v = value
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

/** One CSV row per match: source, ISO time it was found, keywords hit, paste URL, title. */
export function matchesToCsv(matches: MatchRecord[]): string {
  const lines = [CSV_HEADERS.join(',')]
  for (const m of matches) {
    lines.push(
      [
        m.source,
        new Date(m.foundAt).toISOString(),
        m.matchedKeywords.join('; '),
        m.url ?? '',
        m.title,
      ]
        .map(csvCell)
        .join(','),
    )
  }
  return lines.join('\r\n') + '\r\n'
}

/** File name for an export made at `at`, e.g. `shodh-matches-2026-12-02T14-05-09.csv`. */
export function csvFileName(at: Date): string {
  const stamp = at.toISOString().slice(0, 19).replace(/:/g, '-')
  return `shodh-matches-${stamp}.csv`
}

/** Save the matches as a CSV file through a temporary download link. */
export function downloadMatchesCsv(matches: MatchRecord[], at: Date = new Date()): void {
  // Leading BOM so Excel opens the file as UTF-8 (keywords may be non-ASCII).
  const blob = new Blob(['﻿' + matchesToCsv(matches)], { type: 'text/csv;charset=utf-8' })
  const href = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = href
  link.download = csvFileName(at)
  document.body.append(link)
  link.click()
  link.remove()
  // Revoke after the click has been handled so the download isn't cut off.
  setTimeout(() => URL.revokeObjectURL(href), 0)
}
