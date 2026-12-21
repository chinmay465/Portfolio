import { Link } from 'react-router'
import { docs } from '../content/docs.ts'
import { PageHead } from '../components/ui.tsx'
import { usePageMeta } from '../lib/meta.ts'
import { docUrl } from '../lib/docs.ts'

export default function Docs() {
  usePageMeta('Templates and docs', 'Downloadable FDE templates: discovery call guide, scoping doc, eval plan, runbook, postmortem, STAR story bank and more.')
  return (
    <div className="page">
      <PageHead
        kicker="Docs"
        title="Templates, checklists and guides"
        lede="Read them here, print them, or download the Markdown to keep in your learning repo. The application tracker is a CSV that opens in Excel or Google Sheets."
      />
      <ul className="doc-grid">
        {docs.map((d) => (
          <li key={d.id} className="card doc-card">
            <h2>
              <Link to={`/docs/${d.id}`}>{d.title}</Link>
            </h2>
            <p>{d.summary}</p>
            <p className="muted small">Used in: {d.usedIn}</p>
            <p className="doc-actions">
              <Link to={`/docs/${d.id}`} className="btn btn-small">
                Read<span className="sr-only"> {d.title}</span>
              </Link>
              <a href={docUrl(d)} download className="btn btn-small">
                Download {d.file.endsWith('.csv') ? 'CSV' : 'Markdown'}
                <span className="sr-only">: {d.title}</span>
              </a>
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}
