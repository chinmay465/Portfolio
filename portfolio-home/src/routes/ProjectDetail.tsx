import { Suspense, lazy, useEffect } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { projects } from '../data/projects'
import { usePageMeta } from '../hooks/usePageMeta'
import { useSite } from '../context/site'
import PageHead from '../components/PageHead'
import ProjectPanel from '../components/ProjectPanel'
import NotFound from './NotFound'

const SwarDemo = lazy(() => import('../components/demos/SwarDemo'))
const DishaDemo = lazy(() => import('../components/demos/DishaDemo'))
const NivantDemo = lazy(() => import('../components/demos/NivantDemo'))

export default function ProjectDetail() {
  const { id } = useParams()
  const { reduced, health } = useSite()
  const { hash } = useLocation()
  const i = projects.findIndex((p) => p.id === id)
  const p = projects[i]
  usePageMeta(p ? p.name : 'Not found', p ? `${p.name}: ${p.tagline}` : 'This project does not exist.')
  const hasDemo = Boolean(p?.demo)
  // "Try the demo" links land on the demo.
  useEffect(() => {
    if (hash !== '#demo' || !hasDemo) return
    const t = setTimeout(() => document.getElementById('demo')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }), 120)
    return () => clearTimeout(t)
  }, [hash, hasDemo, reduced])
  if (!p) return <NotFound />

  const prev = projects[(i - 1 + projects.length) % projects.length]
  const next = projects[(i + 1) % projects.length]

  return (
    <>
      <PageHead title={p.name} crumbs={[{ to: '/projects', label: 'Projects' }]} intro={p.tagline} />
      <section className="sec sec-tight detail" aria-label={p.name}>
        <ProjectPanel project={p} health={health[p.id]} reduced={reduced} />
      </section>
      {p.id === 'swar' && (
        <section id="demo" className="sec sec-tight demo" aria-labelledby="demo-title">
          <div className="demo-copy">
            <h2 id="demo-title">Try it</h2>
            <p>
              Swar's screens, working, on made-up music. The app itself lives in a private repository, so this is the
              way to see it.
            </p>
            <ul>
              <li>Tap a song to start its radio, or open an album and press Play.</li>
              <li>Swipe the mini player up to open the player, and the player down to close it.</li>
              <li>Play Paper Boats and flip the Song | Video switch at the top of the player.</li>
              <li>Library shows your listening pulse and On repeat; save a song to a playlist from its ⋮ menu.</li>
              <li>The gear in Library opens Settings: song or video, audio quality and cache size.</li>
            </ul>
            <small>Nothing plays out loud: playback is simulated.</small>
          </div>
          <Suspense fallback={<div className="sd-phone" aria-hidden="true" />}>
            <SwarDemo reduced={reduced} />
          </Suspense>
        </section>
      )}
      {p.id === 'nivant' && (
        <section id="demo" className="sec sec-tight demo demo-wide" aria-labelledby="demo-title">
          <div className="demo-copy">
            <h2 id="demo-title">See the idea</h2>
            <p>What the two main controls do, drawn as a waveform: the taller bumps are the voice, the fuzz is noise.</p>
            <small>
              An illustration, not the app or its model: there is no audio here. The APK and the code are linked above.
            </small>
          </div>
          <Suspense fallback={<div className="nv-demo" aria-hidden="true" />}>
            <NivantDemo />
          </Suspense>
        </section>
      )}
      {p.id === 'disha' && (
        <section id="demo" className="sec sec-tight demo demo-wide" aria-labelledby="demo-title">
          <div className="demo-copy">
            <h2 id="demo-title">Try it</h2>
            <p>
              A small working copy of Disha with one short sample lesson. The course itself lives in a private
              repository, so this is the way to see it.
            </p>
            <ul>
              <li>Today shows the next lesson, your streak, XP against the daily goal and your level.</li>
              <li>Press Play: the diagram moves one step per line and the caption highlights each word.</li>
              <li>Pause, skip scenes, change the speed or jump with the scene bar.</li>
              <li>At Your turn the video waits: answer the check, then guess the output and press Run.</li>
              <li>Finish the lesson to see the XP you earned, then find it added on Today.</li>
            </ul>
            <small>
              The course narrates every lesson in a recorded voice and really runs Python and SQL in your browser. This demo
              shows captions only, and its code output is worked out ahead of time.
            </small>
          </div>
          <Suspense fallback={<div className="dd-window" aria-hidden="true" />}>
            <DishaDemo reduced={reduced} />
          </Suspense>
        </section>
      )}
      <nav className="sec sec-tight pager" aria-label="More projects">
        <Link to={`/projects/${prev.id}`} className="pager-link" style={{ '--accent': prev.accent } as React.CSSProperties} viewTransition>
          <span className="pager-hint">Previous</span>
          <span className="pager-name">{prev.name}</span>
        </Link>
        <Link to="/projects" className="pager-all" viewTransition>
          All projects
        </Link>
        <Link
          to={`/projects/${next.id}`}
          className="pager-link pager-next"
          style={{ '--accent': next.accent } as React.CSSProperties}
          viewTransition
        >
          <span className="pager-hint">Next</span>
          <span className="pager-name">{next.name}</span>
        </Link>
      </nav>
    </>
  )
}
