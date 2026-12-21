import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { PageHead } from '../components/ui.tsx'
import { usePageMeta } from '../lib/meta.ts'
import { docById, docUrl } from '../lib/docs.ts'
import { csvToTable, renderMarkdown } from '../lib/markdown.ts'
import NotFound from './NotFound.tsx'

export default function DocPage() {
  const { id } = useParams()
  const doc = id ? docById.get(id) : undefined
  usePageMeta(doc ? doc.title : 'Doc not found', doc?.summary)
  const [state, setState] = useState<{ id: string; html?: string; error?: boolean }>({ id: '' })

  useEffect(() => {
    if (!doc) return
    let alive = true
    fetch(docUrl(doc))
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status))
        return r.text()
      })
      .then((text) => {
        if (!alive) return
        const html = doc.file.endsWith('.csv') ? csvToTable(text) : renderMarkdown(text, { dropTitle: true })
        setState({ id: doc.id, html })
      })
      .catch(() => alive && setState({ id: doc.id, error: true }))
    return () => {
      alive = false
    }
  }, [doc])

  if (!doc) return <NotFound />
  const ready = state.id === doc.id

  return (
    <div className="page doc-page">
      <PageHead kicker="Doc" title={doc.title} lede={doc.summary}>
        <p className="doc-actions no-print">
          <a href={docUrl(doc)} download className="btn btn-small">
            Download {doc.file.endsWith('.csv') ? 'CSV' : 'Markdown'}
          </a>
          <button type="button" className="btn btn-small" onClick={() => window.print()}>
            Print or save as PDF
          </button>
          <Link to="/docs" className="btn btn-small">
            All docs
          </Link>
        </p>
        <p className="muted small">Used in: {doc.usedIn}</p>
      </PageHead>
      {!ready && <p className="loading">Loading…</p>}
      {ready && state.error && (
        <p>
          This doc didn't load. <a href={docUrl(doc)}>Open the file directly</a>.
        </p>
      )}
      {ready && state.html && <article className="prose" dangerouslySetInnerHTML={{ __html: state.html }} />}
    </div>
  )
}
