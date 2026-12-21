import { Link } from 'react-router'
import { bulletRewrites, linkedin, outreach, positioning, resumeGuide } from '../content/career.ts'
import { CopyButton, PageHead, Section } from '../components/ui.tsx'
import { usePageMeta } from '../lib/meta.ts'

export default function Career() {
  usePageMeta('Resume and LinkedIn', 'How to pitch senior frontend experience for Forward Deployed Engineer roles: resume rewrites, LinkedIn and outreach.')
  return (
    <div className="page">
      <PageHead
        kicker="Career"
        title="Pitching frontend experience for FDE roles"
        lede="Hiring managers read an FDE resume for three things: did you ship to production, did you work with the people who use it, and can you handle ambiguity. Your work already has all three. This page helps you say it."
      >
        <p>
          <Link to="/docs/resume-fde-guide">Resume guide (download)</Link> · <Link to="/docs/linkedin-fde-kit">LinkedIn kit (download)</Link> ·{' '}
          <Link to="/companies">Target companies</Link>
        </p>
      </PageHead>

      <Section id="positioning" title="Your pitch">
        <ul className="list list-plus">
          {positioning.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Section>

      <Section id="principles" title="Resume principles">
        <ol className="framework">
          {resumeGuide.map((g) => (
            <li key={g.principle}>
              <strong>{g.principle}</strong>
              <p>{g.detail}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="bullets" title="Bullet rewrites">
        <p className="muted">
          The “after” lines leave room for your real numbers. Never add a figure you can't explain in an interview.
        </p>
        <ol className="rewrites">
          {bulletRewrites.map((b) => (
            <li key={b.after} className="card rewrite">
              <p className="before">
                <span className="tag">Before</span> {b.before}
              </p>
              <p className="after">
                <span className="tag tag-ok">After</span> {b.after}
              </p>
              <p className="muted small">{b.why}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="linkedin" title="LinkedIn">
        <h3>Headline options</h3>
        <ul className="copy-list">
          {linkedin.headlines.map((h) => (
            <li key={h}>
              <span>{h}</span>
              <CopyButton text={h} />
            </li>
          ))}
        </ul>
        <h3>About</h3>
        <div className="card copy-block">
          <p className="pre">{linkedin.about}</p>
          <CopyButton text={linkedin.about} label="Copy About" />
        </div>
        <div className="two-col">
          <div>
            <h3>Featured section</h3>
            <ul className="list">
              {linkedin.featured.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Tips</h3>
            <ul className="list">
              {linkedin.tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      <Section id="outreach" title="Outreach messages">
        <div className="outreach-grid">
          {outreach.map((o) => (
            <article key={o.title} className="card">
              <h3>{o.title}</h3>
              <p className="muted small">{o.when}</p>
              <p className="pre message">{o.message}</p>
              <CopyButton text={o.message} />
            </article>
          ))}
        </div>
      </Section>
    </div>
  )
}
