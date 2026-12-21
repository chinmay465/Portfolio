import { Marked, type Tokens } from 'marked'

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

const marked = new Marked({
  gfm: true,
  renderer: {
    // Task-list boxes are for print and download; on screen a labelled visual box is clearer than a dead input.
    checkbox({ checked }: Tokens.Checkbox) {
      return `<span class="md-box${checked ? ' is-checked' : ''}" aria-hidden="true"></span><span class="sr-only">${checked ? 'Done: ' : 'To do: '}</span>`
    },
    // Docs are our own files, but raw HTML is shown as text anyway so nothing in a doc can run.
    html(token: Tokens.HTML | Tokens.Tag) {
      return escapeHtml(token.text)
    },
    link(token: Tokens.Link) {
      const href = token.href ?? ''
      const safe = /^(https?:|mailto:|\/|#)/i.test(href) ? href : '#'
      const text = this.parser.parseInline(token.tokens)
      const external = /^https?:/i.test(safe)
      return `<a href="${escapeHtml(safe)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${text}${external ? '<span class="sr-only"> (opens in a new tab)</span>' : ''}</a>`
    },
    table(token: Tokens.Table) {
      const head = token.header.map((c) => `<th scope="col">${this.parser.parseInline(c.tokens)}</th>`).join('')
      const rows = token.rows.map((row) => `<tr>${row.map((c) => `<td>${this.parser.parseInline(c.tokens)}</td>`).join('')}</tr>`).join('')
      return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`
    },
  },
})

/** Markdown to HTML. dropTitle removes the first H1, since the page header already shows the title. */
export function renderMarkdown(src: string, opts: { dropTitle?: boolean } = {}): string {
  const text = opts.dropTitle ? src.replace(/^\s*#\s+[^\n]*\n/, '') : src
  return marked.parse(text, { async: false })
}

/** Minimal RFC 4180 CSV parser: quoted fields, doubled quotes, commas and newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (ch === '"') quoted = false
      else field += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += ch
  }
  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

export function csvToTable(text: string): string {
  const [head, ...rows] = parseCsv(text)
  if (!head) return '<p>Empty file.</p>'
  const th = head.map((h) => `<th scope="col">${escapeHtml(h)}</th>`).join('')
  const body = rows.map((r) => `<tr>${head.map((_, i) => `<td>${escapeHtml(r[i] ?? '')}</td>`).join('')}</tr>`).join('')
  return `<div class="table-wrap"><table><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table></div>`
}
