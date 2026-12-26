import { useRef } from 'react'
import { Link } from 'react-router'
import { offlineLabel, type Project } from '../data/projects'
import { healthLabel, type Health } from '../hooks/usePings'
import { useInView, useMagnetic, useRevealed } from '../hooks/motion'
import Tilt from './Tilt'
import { VISUALS } from './visuals'

interface Props {
  project: Project
  /** Ping result for web apps; absent for the Android apps and private apps. */
  health?: Health
  reduced: boolean
}

export default function ProjectPanel({ project: p, health, reduced }: Props) {
  const ref = useRef<HTMLElement>(null)
  const visRef = useRef<HTMLDivElement>(null)
  const revealed = useRevealed(ref)
  const visible = useInView(visRef, '80px')
  const cta = useMagnetic<HTMLAnchorElement>(0.25)
  const Visual = VISUALS[p.id]

  return (
    <article
      ref={ref}
      id={p.id}
      className="panel"
      data-revealed={revealed || reduced}
      style={{ '--accent': p.accent } as React.CSSProperties}
      aria-labelledby={`${p.id}-title`}
    >
      <div className="panel-copy">
        <svg className="panel-glyph" viewBox="0 0 600 210" aria-hidden="true">
          <text x="4" y="150">
            {p.glyph}
          </text>
        </svg>
        <div className="panel-heading">
          <h3 id={`${p.id}-title`}>{p.name}</h3>
          {health ? (
            <span className={`pill pill-${health.state}`}>
              <i aria-hidden="true" />
              {healthLabel(health)}
            </span>
          ) : (
            <span className="pill pill-native">
              <i aria-hidden="true" />
              {offlineLabel(p)}
            </span>
          )}
        </div>
        <p className="panel-meaning">
          {p.glyph} means {p.meaning}. {p.live
            ? `${p.kind} on Render.`
            : p.kind === 'Android app'
              ? `${p.kind}, built and privacy-checked in CI.`
              : `${p.kind} in a private repository, tested in CI.`}
        </p>
        <p className="panel-tagline">{p.tagline}</p>
        <ul className="panel-points">
          {p.points.map((pt) => (
            <li key={pt}>{pt}</li>
          ))}
        </ul>
        <ul className="chips" aria-label="Built with">
          {p.stack.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <div className="panel-actions">
          {p.live || p.download ? (
            <a
              ref={cta}
              className="btn btn-primary"
              href={p.live ?? p.download}
              target="_blank"
              rel="noopener noreferrer"
            >
              {p.live ? `Open ${p.name}` : 'Get the APK'}
            </a>
          ) : (
            <Link ref={cta} className="btn btn-primary" to={`/projects/${p.id}#${p.demo ? 'demo' : 'how'}`} viewTransition>
              {p.demo ? 'Try the demo' : 'How it works'}
            </Link>
          )}
          {p.live && p.download && (
            <a className="btn btn-ghost" href={p.download} target="_blank" rel="noopener noreferrer">
              Get the APK
            </a>
          )}
          {p.code && (
            <a className="btn btn-ghost" href={p.code} target="_blank" rel="noopener noreferrer">
              View the code
            </a>
          )}
        </div>
      </div>
      <div ref={visRef} className="panel-visual">
        <Tilt reduced={reduced}>
          <Visual active={visible && !reduced} />
        </Tilt>
      </div>
    </article>
  )
}
