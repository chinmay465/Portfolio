import { useSearchParams } from 'react-router'
import { REPO_URL, projects, type Project } from '../data/projects'
import { usePageMeta } from '../hooks/usePageMeta'
import PageHead from '../components/PageHead'
import ProjectCard from '../components/ProjectCard'
import PreviewHint from '../components/PreviewHint'

// Short button labels keep all three on one line on a phone; the list's name says it in full.
const FILTERS: { id: string; label: string; region: string; test: (p: Project) => boolean }[] = [
  { id: 'all', label: 'All', region: 'All projects', test: () => true },
  { id: 'web', label: 'Web', region: 'Web apps', test: (p) => Boolean(p.live) },
  { id: 'android', label: 'Android', region: 'Android apps', test: (p) => p.kind === 'Android app' || Boolean(p.download) },
]

export default function Projects() {
  usePageMeta('Projects', `${projects.length} side projects by Chinmay Upare: web apps in React, TypeScript and Python, and Android apps in Kotlin.`)
  const [params, setParams] = useSearchParams()
  const current = FILTERS.find((f) => f.id === params.get('type')) ?? FILTERS[0]
  const list = projects.filter(current.test)
  const coded = projects.filter((p) => p.code).length
  const closed = projects
    .filter((p) => !p.code)
    .map((p) => `${p.name}'s`)
    .join(' and ')

  return (
    <>
      <PageHead
        title="Projects"
        intro={
          <>
            Each is a complete app, tested in CI. {coded} of them share{' '}
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
              one public repository
            </a>
            {closed && `; ${closed} code is private`}. <PreviewHint /> Open a card for the full story.
          </>
        }
      >
        <div className="filters" role="group" aria-label="Filter projects">
          {FILTERS.map((f) => {
            const on = f.id === current.id
            const count = projects.filter(f.test).length
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={on}
                className={on ? 'on' : undefined}
                onClick={() => setParams(f.id === 'all' ? {} : { type: f.id }, { replace: true, preventScrollReset: true })}
              >
                {f.label}
                <span>{count}</span>
              </button>
            )
          })}
        </div>
      </PageHead>

      <section className="sec sec-tight" aria-label={current.region}>
        <div className="pgrid" key={current.id}>
          {list.map((p, i) => (
            <ProjectCard key={p.id} project={p} index={i} />
          ))}
        </div>
      </section>
    </>
  )
}
