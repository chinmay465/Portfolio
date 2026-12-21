import { Link } from 'react-router'
import { companies, companyNotes } from '../content/companies.ts'
import { PageHead, Section } from '../components/ui.tsx'
import { usePageMeta } from '../lib/meta.ts'

const tierText: Record<1 | 2 | 3, { title: string; detail: string }> = {
  1: { title: 'Apply first', detail: 'Best fit for your stack and domain today.' },
  2: { title: 'Strong next options', detail: 'Good fit once Phase 4 projects are done.' },
  3: { title: 'Stretch and global', detail: 'Higher bar, often outside India. Worth tracking.' },
}

export default function Companies() {
  usePageMeta('Target companies', 'Companies hiring Forward Deployed Engineers in India and remote, sorted by fit for a senior frontend developer.')
  return (
    <div className="page">
      <PageHead
        kicker="Companies"
        title="Where FDEs get hired"
        lede="Built from the job posts read during research on 21 December 2026. A closed post still shows that the team hires for the role, so check their careers page every week."
      >
        <p>
          <Link to="/docs/application-tracker">Application tracker (CSV)</Link>
        </p>
      </PageHead>

      <Section id="notes" title="Read this first">
        <ul className="list">
          {companyNotes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </Section>

      {([1, 2, 3] as const).map((tier) => (
        <Section key={tier} id={`tier-${tier}`} title={`Tier ${tier}: ${tierText[tier].title}`}>
          <p className="muted">{tierText[tier].detail}</p>
          <ul className="company-grid">
            {companies
              .filter((c) => c.tier === tier)
              .map((c) => (
                <li key={`${c.name}-${c.role}`} className="card company">
                  <div className="company-head">
                    <h3>{c.name}</h3>
                    <span className={`badge ${c.status === 'open' ? 'badge-done' : ''}`}>{c.status === 'open' ? 'Open when checked' : 'Post closed'}</span>
                  </div>
                  <p className="company-role">
                    {c.role} · {c.location}
                  </p>
                  <p>{c.fit}</p>
                  <p className="chips">
                    {c.stack.map((s) => (
                      <span key={s} className="chip">
                        {s}
                      </span>
                    ))}
                  </p>
                  <a href={c.url} target="_blank" rel="noopener noreferrer">
                    View the post<span className="sr-only"> for {c.name} (opens in a new tab)</span>
                  </a>
                </li>
              ))}
          </ul>
        </Section>
      ))}
    </div>
  )
}
