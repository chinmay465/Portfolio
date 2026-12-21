import { Link } from 'react-router'
import { gaps, pay, roleIntro, roleSources, skillDemand, strengths } from '../content/role.ts'
import { PageHead, Section } from '../components/ui.tsx'
import { usePageMeta } from '../lib/meta.ts'
import { moduleById } from '../lib/modules.ts'

export default function Role() {
  usePageMeta('The FDE role', 'What a Forward Deployed Engineer does, what job posts ask for, pay in India and how a senior frontend developer fits.')
  return (
    <div className="page">
      <PageHead
        kicker="Start here"
        title="What a Forward Deployed Engineer does"
        lede="The short version: you sit with a customer, work out what they actually need, build it into their systems and ship it to production. The longer version, with sources, is below."
      />

      <div className="intro-grid">
        {roleIntro.map((s) => (
          <article key={s.title} className="card">
            <h2>{s.title}</h2>
            <p>{s.body}</p>
          </article>
        ))}
      </div>

      <Section id="demand" title="What 21 FDE job posts ask for">
        <p className="muted">Share of 21 engineering FDE posts (OpenAI, Anthropic, Palantir, Razorpay, Sarvam, DevRev and others) that name each skill.</p>
        <ul className="bars">
          {skillDemand.map((s) => (
            <li key={s.skill}>
              <span className="bar-label">{s.skill}</span>
              <span className="bar-track" aria-hidden="true">
                <span className="bar-fill" style={{ width: `${s.share}%` }} />
              </span>
              <span className="bar-num">{s.share}%</span>
            </li>
          ))}
        </ul>
      </Section>

      <div className="two-col">
        <Section id="strengths" title="Your strengths">
          <ul className="list list-plus">
            {strengths.map((s) => (
              <li key={s.skill}>
                <strong>{s.skill}.</strong> {s.detail}
              </li>
            ))}
          </ul>
        </Section>
        <Section id="gaps" title="Your gaps, biggest first">
          <ol className="list">
            {gaps.map((g) => (
              <li key={g.skill}>
                <strong>{g.skill}.</strong> {g.detail}{' '}
                <Link to={`/modules/${g.module}`}>{moduleById.get(g.module)?.title}</Link>
              </li>
            ))}
          </ol>
        </Section>
      </div>

      <Section id="pay" title="Pay">
        <p className="muted">FDE is a title, not a fixed level, so data is thin and sources disagree. Read the reliability column.</p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">What</th>
                <th scope="col">Figure</th>
                <th scope="col">Reliability</th>
              </tr>
            </thead>
            <tbody>
              {pay.map((row) => (
                <tr key={row.label}>
                  <th scope="row">
                    <a href={row.source.url} target="_blank" rel="noopener noreferrer">
                      {row.label}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </th>
                  <td>{row.value}</td>
                  <td className="muted">{row.reliability}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="sources" title="Sources">
        <ul className="sources">
          {roleSources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer">
                {s.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      </Section>

      <p className="cta-row">
        <Link className="btn btn-primary" to="/roadmap">
          See the 24-week roadmap
        </Link>
        <Link className="btn" to="/docs/skills-gap-self-assessment">
          Score yourself first
        </Link>
      </p>
    </div>
  )
}
