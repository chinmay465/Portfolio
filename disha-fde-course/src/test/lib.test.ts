import { describe, expect, it } from 'vitest'
import { csvToTable, parseCsv, renderMarkdown } from '../lib/markdown.ts'
import { countDone, parseProgress, progress, STORAGE_KEY } from '../lib/progress.ts'
import { searchIndex } from '../lib/search.ts'

describe('progress', () => {
  it('toggles, persists and resets', () => {
    progress.reset()
    progress.toggle('w01-t1')
    expect(progress.isDone('w01-t1')).toBe(true)
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).done['w01-t1']).toBeTypeOf('number')
    progress.toggle('w01-t1')
    expect(progress.isDone('w01-t1')).toBe(false)
    progress.setMany(['a', 'b'], true)
    expect(countDone(progress.get(), ['a', 'b', 'c'])).toBe(2)
    progress.reset()
    expect(countDone(progress.get(), ['a', 'b'])).toBe(0)
  })

  it('round-trips a backup and rejects anything else', () => {
    progress.reset()
    progress.toggle('x:one')
    const backup = progress.export()
    progress.reset()
    const parsed = parseProgress(backup)
    expect(parsed).not.toBeNull()
    progress.replace(parsed!)
    expect(progress.isDone('x:one')).toBe(true)
    expect(parseProgress('not json')).toBeNull()
    expect(parseProgress('{"version":2,"done":{}}')).toBeNull()
    expect(parseProgress('{"version":1,"done":{"a":"yes","b":5}}')?.done).toEqual({ b: 5 })
  })
})

describe('markdown and csv', () => {
  it('renders GFM tables and task lists, escapes raw HTML and drops the title', () => {
    const html = renderMarkdown('# Title\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n- [ ] item\n\n<script>alert(1)</script>', { dropTitle: true })
    expect(html).not.toContain('<h1')
    expect(html).toContain('<table>')
    expect(html).toContain('md-box')
    expect(html).toContain('To do: ')
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
  })

  it('opens external links in a new tab and neutralises javascript links', () => {
    expect(renderMarkdown('[x](https://example.com)')).toContain('rel="noopener noreferrer"')
    expect(renderMarkdown('[x](javascript:alert(1))')).toContain('href="#"')
  })

  it('parses quoted CSV fields', () => {
    expect(parseCsv('a,b\n"x, y","say ""hi"""\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"'],
    ])
    expect(csvToTable('h\n<b>\n')).toContain('&lt;b&gt;')
  })
})

describe('search', () => {
  it('finds modules, projects and questions by keyword', () => {
    const hits = searchIndex('webhooks')
    expect(hits.length).toBeGreaterThan(0)
    expect(searchIndex('decomposition').some((h) => h.kind === 'Question')).toBe(true)
    expect(searchIndex('')).toEqual([])
    expect(searchIndex('zzzzqqq')).toEqual([])
  })
})
