import { useCallback, useEffect, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { isNow } from '../shared/deal.ts'
import { isExtraordinary } from '../shared/discount.ts'
import type { Settings } from '../shared/types.ts'
import AlertsView from './AlertsView.tsx'
import { errorText, getFeed, loadSettings, saveSettings, scanNow } from './api.ts'
import type { Feed } from './api.ts'
import FeedView from './FeedView.tsx'
import { ago } from './format.ts'
import SourcesView from './SourcesView.tsx'

const TABS = [
  { id: 'offers', label: 'Offers' },
  { id: 'alerts', label: 'Alerts' },
  { id: 'sources', label: 'Sources' },
] as const
type Tab = (typeof TABS)[number]['id']

const icons = {
  offers: <path d="M3 12 12 3h8a1 1 0 0 1 1 1v8l-9 9a1.5 1.5 0 0 1-2 0l-7-7a1.5 1.5 0 0 1 0-2ZM16.5 7.5h.01" />,
  alerts: <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0" />,
  sources: <path d="M4 11a9 9 0 0 1 9 9M4 4a16 16 0 0 1 16 16M5 19h.01" />,
}
const Icon = ({ name }: { name: keyof typeof icons }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {icons[name]}
  </svg>
)

export default function App() {
  const [tab, setTab] = useState<Tab>('offers')
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const [feed, setFeed] = useState<Feed | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  /** Reads the stored offers; true when that worked. */
  const load = useCallback(async (): Promise<boolean> => {
    try {
      setFeed(await getFeed())
      setError(null)
      return true
    } catch (err) {
      setError(errorText(err))
      return false
    }
  }, [])

  const check = useCallback(async () => {
    setBusy(true)
    try {
      await scanNow()
      await load()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
      setNow(Date.now())
    }
  }, [load])

  useEffect(() => {
    // Show what's stored straight away. The free server sleeps when idle and can take a
    // minute to answer, so keep trying, a little more slowly each time, until it does.
    let stopped = false
    let retry: ReturnType<typeof setTimeout> | undefined
    const first = async (wait: number) => {
      if ((await load()) || stopped) return
      retry = setTimeout(() => void first(Math.min(wait * 2, 30_000)), wait)
    }
    void first(3_000)
    const tick = setInterval(() => setNow(Date.now()), 30_000)
    const poll = setInterval(() => void load(), 120_000)
    const onMsg = (e: MessageEvent) => e.data?.type === 'refresh' && void load()
    navigator.serviceWorker?.addEventListener('message', onMsg)
    return () => {
      stopped = true
      clearTimeout(retry)
      clearInterval(tick)
      clearInterval(poll)
      navigator.serviceWorker?.removeEventListener('message', onMsg)
    }
  }, [load])

  useEffect(() => {
    // Once the first feed arrives, check the sources too if the last check is stale.
    if (feed && (!feed.lastScan || Date.now() - Date.parse(feed.lastScan.at) > 8 * 60_000) && !busy) void check()
  }, [feed === null])

  const save = async (s: Settings) => setSettings(await saveSettings(s))
  const wowNow = (feed?.deals ?? []).some((d) => isNow(d, settings.nowHours, now) && isExtraordinary(d, settings.extraordinary.threshold))
  const last = feed?.lastScan?.at

  // Arrow keys, Home and End move between tabs, as for any tab list.
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const moves: Record<string, number> = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 }
    const to = moves[e.key]
    if (to === undefined) return
    e.preventDefault()
    const next = TABS[(to + TABS.length) % TABS.length].id
    setTab(next)
    document.getElementById(`tab-${next}`)?.focus()
  }

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <img src="/icon-192.png" alt="" />
          <div>
            <h1>
              Bachat<span lang="hi">बचत</span>
            </h1>
            <p>{last ? `Checked ${ago(last, now)}` : 'Offer alerts'}</p>
          </div>
        </div>
        <button className="check" onClick={() => void check()} aria-busy={busy} disabled={busy}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5" />
          </svg>
          {busy ? 'Checking…' : 'Check now'}
        </button>
      </header>

      {error && <div className="error" role="alert">{error}</div>}

      <main>
        <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
          {tab === 'offers' && <FeedView deals={feed?.deals ?? []} settings={settings} now={now} loading={!feed} checking={busy} />}
          {tab === 'alerts' && <AlertsView settings={settings} onSave={save} />}
          {tab === 'sources' && <SourcesView status={feed?.sources ?? []} settings={settings} now={now} onSave={save} />}
        </div>
      </main>

      <nav className="tabs" role="tablist" aria-label="Sections">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            role="tab"
            aria-selected={tab === t.id}
            aria-controls="panel"
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => onTabKey(e, i)}
          >
            <Icon name={t.id} />
            {t.label}
            {t.id === 'offers' && wowNow && tab !== 'offers' && (
              <span className="dot">
                <span className="sr-only">, extraordinary deal live</span>
              </span>
            )}
          </button>
        ))}
      </nav>
    </div>
  )
}
