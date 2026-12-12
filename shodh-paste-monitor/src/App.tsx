import { useCallback, useEffect, useRef, useState } from 'react'
import Controls from './components/Controls.tsx'
import Feed from './components/Feed.tsx'
import MatchAnnouncer from './components/MatchAnnouncer.tsx'
import { newSessionId, openStream, startMonitor, stopMonitor } from './lib/api.ts'
import type { StreamEvent } from './lib/api.ts'
import { downloadMatchesCsv } from './lib/csv.ts'
import { formatElapsed } from './lib/format.ts'
import type { MatchRecord, RunConfig, Snapshot, StartBody, Stats } from './lib/types.ts'

const emptyStats: Stats = { scanned: 0, matched: 0, startedAt: null, lastPollAt: null, errors: 0 }

/** Where the live feed connection stands. */
type Link = 'connecting' | 'open' | 'retrying' | 'lost'
type Pending = 'starting' | 'stopping' | null

export default function App() {
  const [session] = useState(newSessionId)
  const [link, setLink] = useState<Link>('connecting')
  const [running, setRunning] = useState(false)
  const [pending, setPending] = useState<Pending>(null)
  const [stats, setStats] = useState<Stats>(emptyStats)
  const [matches, setMatches] = useState<MatchRecord[]>([])
  const [runConfig, setRunConfig] = useState<RunConfig | null>(null)
  const [notice, setNotice] = useState('')
  const [elapsed, setElapsed] = useState(0)

  const startedAt = useRef<number | null>(null)
  /** Server start time of the run on screen; a different one means a new run. */
  const runId = useRef<number | null>(null)
  const runningRef = useRef(false)
  /** Set while this tab asked to stop, so that stop isn't reported as unexpected. */
  const stopRequested = useRef(false)

  useEffect(() => {
    if (!running) return
    const id = setInterval(() => {
      if (startedAt.current !== null) setElapsed(Date.now() - startedAt.current)
    }, 250)
    return () => clearInterval(id)
  }, [running])

  /**
   * Apply a snapshot from the stream or from a start/stop reply. Both can carry
   * the same run, so a run is only (re)set up the first time its start time is seen.
   */
  const applySnapshot = useCallback((snap: Snapshot) => {
    if (snap.running) {
      if (snap.stats.startedAt !== runId.current) {
        runId.current = snap.stats.startedAt
        startedAt.current = Date.now()
        setElapsed(0)
        setMatches([])
        setRunConfig(snap.config)
      }
    } else if (runningRef.current && !stopRequested.current) {
      setNotice('Monitoring stopped on the server (it may have restarted). Press Start to run it again.')
    }
    runningRef.current = snap.running
    setRunning(snap.running)
    setStats(snap.stats)
  }, [])

  // One stream per tab, open for the page's whole life. Opening it before Start
  // means the first poll's matches are never missed.
  useEffect(() => {
    const onEvent = (ev: StreamEvent) => {
      if (ev.type === 'status') {
        setLink('open')
        applySnapshot(ev)
      } else if (ev.type === 'match') setMatches((m) => [...m, ev.match])
      else if (ev.type === 'scan') setStats(ev.stats)
      else if (ev.type === 'provider_error') setNotice(`${ev.provider}: ${ev.message}`)
    }
    const es = openStream(session, {
      onEvent,
      onDisconnect: (retrying) => setLink(retrying ? 'retrying' : 'lost'),
    })
    return () => es.close()
  }, [session, applySnapshot])

  const handleStart = useCallback(
    async (body: StartBody, accessToken?: string) => {
      setNotice('')
      setPending('starting')
      stopRequested.current = false
      try {
        applySnapshot(await startMonitor(session, body, accessToken))
      } catch (e) {
        setNotice(e instanceof Error ? e.message : 'Couldn’t start monitoring.')
      } finally {
        setPending(null)
      }
    },
    [session, applySnapshot],
  )

  const handleStop = useCallback(async () => {
    setPending('stopping')
    stopRequested.current = true
    try {
      applySnapshot(await stopMonitor(session))
    } catch (e) {
      stopRequested.current = false
      setNotice(e instanceof Error ? e.message : 'Couldn’t stop monitoring.')
    } finally {
      setPending(null)
    }
  }, [session, applySnapshot])

  const state =
    link === 'lost' ? 'offline' : link !== 'open' ? 'connecting…' : running ? 'watching' : 'idle'

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className={running ? 'dot live' : 'dot'} aria-hidden="true" />
          <h1>Shodh <span className="sub">· paste keyword monitor</span></h1>
          <span className={`state ${link === 'lost' ? 'bad' : ''}`}>{state}</span>
        </div>
        <div className="clock">
          <span className="clock-label">elapsed</span>
          <span className="timer">{formatElapsed(elapsed)}</span>
        </div>
      </header>

      {link === 'lost' && (
        <p className="banner" role="alert">
          Lost the connection to the Shodh server. Reload the page to reconnect.
        </p>
      )}

      <main className="layout">
        <Controls
          running={running}
          pending={pending}
          connected={link === 'open'}
          notice={notice}
          onStart={handleStart}
          onStop={handleStop}
        />

        <section className="panel feed-panel" aria-labelledby="feed-title">
          <div className="feed-head">
            <h2 id="feed-title">Live feed</h2>
            <div className="stats-inline">
              <span><strong>{stats.scanned}</strong> scanned</span>
              <span><strong>{stats.matched}</strong> {stats.matched === 1 ? 'match' : 'matches'}</span>
              <span><strong>{stats.errors}</strong> {stats.errors === 1 ? 'error' : 'errors'}</span>
              <button
                type="button"
                className="btn export"
                disabled={!matches.length}
                onClick={() => downloadMatchesCsv(matches)}
                title="Download every match in the feed as a CSV file"
              >
                Export CSV
              </button>
            </div>
          </div>
          <Feed matches={matches} runConfig={runConfig} running={running} />
          <MatchAnnouncer matches={matches} />
        </section>
      </main>
    </div>
  )
}
