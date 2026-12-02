import { describe, expect, it } from 'vitest'
import { csvCell, csvFileName, matchesToCsv } from './csv.ts'
import type { MatchRecord } from './types.ts'

function match(over: Partial<MatchRecord> = {}): MatchRecord {
  return {
    id: 'm1',
    source: 'mock',
    title: 'Acme notes',
    url: 'https://example.com/p/1',
    matchedKeywords: ['acme'],
    snippet: 'acme stuff',
    size: 10,
    foundAt: Date.UTC(2026, 11, 2, 8, 30, 5),
    pasteTime: null,
    ...over,
  }
}

describe('csvCell', () => {
  it('leaves plain values alone', () => {
    expect(csvCell('mock')).toBe('mock')
  })

  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('line1\nline2')).toBe('"line1\nline2"')
  })

  it('defuses values a spreadsheet would run as formulas', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(csvCell('+1')).toBe("'+1")
    expect(csvCell('-2')).toBe("'-2")
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)")
  })
})

describe('matchesToCsv', () => {
  it('writes a header and one row per match with source, time, keywords and URL', () => {
    const csv = matchesToCsv([
      match(),
      match({ id: 'm2', source: 'pastebin', matchedKeywords: ['acme', 'billing'], url: null, title: 'a, b' }),
    ])
    expect(csv.split('\r\n')).toEqual([
      'source,time,keywords,url,title',
      'mock,2026-12-02T08:30:05.000Z,acme,https://example.com/p/1,Acme notes',
      'pastebin,2026-12-02T08:30:05.000Z,acme; billing,,"a, b"',
      '',
    ])
  })

  it('writes only the header when there are no matches', () => {
    expect(matchesToCsv([])).toBe('source,time,keywords,url,title\r\n')
  })
})

describe('csvFileName', () => {
  it('stamps the file with a filesystem-safe UTC time', () => {
    expect(csvFileName(new Date(Date.UTC(2026, 11, 2, 14, 5, 9)))).toBe('shodh-matches-2026-12-02T14-05-09.csv')
  })
})
