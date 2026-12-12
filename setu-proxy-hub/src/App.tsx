import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import ApiView from './components/ApiView.tsx'
import BrowseView from './components/BrowseView.tsx'
import type { BrowseState } from './components/BrowseView.tsx'
import PoolView from './components/PoolView.tsx'
import TunnelView from './components/TunnelView.tsx'
import { ApiError, fetchReader, getConfig, getPool, search, setToken } from './lib/api.ts'
import { asUrl } from './lib/format.ts'
import type { Config, PoolSnapshot } from './lib/types.ts'

type Tab = 'browse' | 'pool' | 'tunnel' | 'api'

export default function App() {
  const [config, setConfig] = useState<Config | null>(null)
  const [pool, setPool] = useState<PoolSnapshot | null>(null)
  const [tab, setTab] = useState<Tab>('browse')
  const [input, setInput] = useState('')
  const [engine, setEngine] = useState('')
  const [sticky, setSticky] = useState(true)
  const [state, setState] = useState<BrowseState>({ kind: 'idle' })
  const [history, setHistory] = useState<BrowseState[]>([])
  const [needToken, setNeedToken] = useState(false)
  const [tokenDraft, setTokenDraft] = useState('')
  const [tokenRejected, setTokenRejected] = useState(false)
  /** The server didn't answer the last pool check (asleep, restarting or down). */
  const [offline, setOffline] = useState(false)
  const needTokenRef = useRef(false)
  /** Only the newest browse request may change the view; older answers are dropped. */
  const requestId = useRef(0)

  const markNeedToken = useCallback((need: boolean) => {
    needTokenRef.current = need
    setNeedToken(need)
  }, [])

  /** Returns false when the server refused the token. */
  const loadPool = useCallback(async (): Promise<boolean> => {
    try {
      setPool(await getPool())
      setOffline(false)
      markNeedToken(false)
      return true
    } catch (e) {
      if (e instanceof ApiError) {
        setOffline(false)
        if (e.status === 401) {
          markNeedToken(true)
          return false
        }
      } else {
        setOffline(true)
      }
      return true
    }
  }, [markNeedToken])

  useEffect(() => {
    getConfig().then(setConfig).catch(() => setConfig(null))
    const first = setTimeout(() => void loadPool(), 0)
    // Poll while the tab is visible and the token (if any) is known to work.
    const t = setInterval(() => {
      if (document.visibilityState === 'visible' && !needTokenRef.current) void loadPool()
    }, 3000)
    return () => {
      clearTimeout(first)
      clearInterval(t)
    }
  }, [loadPool])

  const go = useCallback(
    async (next: { url?: string; query?: string }, push = true) => {
      setTab('browse')
      if (push && (state.kind === 'results' || state.kind === 'page')) setHistory((h) => [...h.slice(-30), state])
      const id = ++requestId.current
      const show = (s: BrowseState) => {
        if (id === requestId.current) setState(s)
      }
      const fail = (e: unknown) => {
        if (e instanceof ApiError && e.status === 401) markNeedToken(true)
        show({ kind: 'error', message: e instanceof Error ? e.message : String(e) })
      }
      if (next.url) {
        setInput(next.url)
        show({ kind: 'loading', label: `Fetching ${next.url}` })
        try {
          const r = await fetchReader(next.url, sticky)
          show({ kind: 'page', url: next.url, ...r })
        } catch (e) {
          fail(e)
        }
      } else if (next.query) {
        show({ kind: 'loading', label: `Searching “${next.query}”` })
        try {
          show({ kind: 'results', data: await search(next.query, engine || undefined) })
        } catch (e) {
          fail(e)
        }
      }
    },
    [engine, state, sticky, markNeedToken],
  )

  function submit(e: FormEvent) {
    e.preventDefault()
    const v = input.trim()
    if (!v) return
    const url = asUrl(v)
    void go(url ? { url } : { query: v })
  }

  function back() {
    const prev = history[history.length - 1]
    if (!prev) return
    requestId.current++ // a request still in flight shouldn't replace the page we went back to
    setHistory((h) => h.slice(0, -1))
    setState(prev)
    if (prev.kind === 'page') setInput(prev.url)
    if (prev.kind === 'results') setInput(prev.data.query)
  }

  async function saveToken(e: FormEvent) {
    e.preventDefault()
    const t = tokenDraft.trim()
    if (!t) return
    setToken(t)
    setTokenDraft('')
    setTokenRejected(!(await loadPool()))
  }

  const live = pool?.alive ?? 0
  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className={`dot ${live ? 'live' : ''}`} aria-hidden="true" />
          <h1>
            सेतु · Setu <span className="sub">free-proxy hub</span>
          </h1>
        </div>
        <div className="pill" title="Validated proxies ready to use">
          {pool?.refreshing ? (
            <>
              checking {pool.progress.checked}/{pool.progress.total} · <strong>{live}</strong> live
            </>
          ) : (
            <>
              <strong>{live}</strong> proxies live
            </>
          )}
        </div>
      </header>

      {config?.locked && (
        <p className="banner danger">This is a public deployment without SETU_TOKEN, so fetching and search are disabled. Set SETU_TOKEN on the server to enable them.</p>
      )}
      {offline && (
        <p className="banner danger" role="alert">
          Can’t reach the Setu server. It may be waking up (about 20 seconds on the free tier); this page keeps retrying.
        </p>
      )}
      {needToken && (
        <form className="banner" onSubmit={(e) => void saveToken(e)}>
          <label htmlFor="setu-token">
            {tokenRejected ? 'That token didn’t work. Check it and try again:' : 'This Setu needs an access token (SETU_TOKEN):'}
          </label>
          <input
            id="setu-token"
            type="password"
            autoComplete="off"
            placeholder="SETU_TOKEN"
            value={tokenDraft}
            onChange={(e) => setTokenDraft(e.target.value)}
          />
          <button className="btn primary small" type="submit" disabled={!tokenDraft.trim()}>
            Save
          </button>
        </form>
      )}

      <form className="omnibox" role="search" onSubmit={submit}>
        <button type="button" className="btn icon" onClick={back} disabled={!history.length} aria-label="Back">
          ←
        </button>
        <input
          type="text"
          aria-label="Search the web or enter a URL"
          placeholder="Search the web or enter a URL — everything goes through a free proxy"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          autoFocus
        />
        <select value={engine} onChange={(e) => setEngine(e.target.value)} aria-label="Search engine">
          <option value="">auto</option>
          {(config?.engines ?? []).map((en) => (
            <option key={en} value={en}>
              {en === 'google' ? 'google (via Startpage)' : en}
            </option>
          ))}
        </select>
        <button className="btn primary" type="submit">
          Go
        </button>
      </form>

      <nav className="tabs" aria-label="Views">
        {(['browse', 'pool', 'tunnel', 'api'] as Tab[]).map((t) => (
          <button key={t} type="button" className={tab === t ? 'active' : ''} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t === 'browse' ? 'Browse' : t === 'pool' ? `Pool (${live})` : t === 'tunnel' ? 'Tunnel (VPN-like)' : 'Use from other apps'}
          </button>
        ))}
        {tab === 'browse' && (
          <label className="check right" title="Keep the same proxy per site for 10 minutes">
            <input type="checkbox" checked={sticky} onChange={(e) => setSticky(e.target.checked)} />
            same IP per site
          </label>
        )}
      </nav>

      <main className="content">
        {tab === 'browse' && <BrowseView state={state} onOpen={(url) => void go({ url })} />}
        {tab === 'pool' && <PoolView pool={pool} needToken={needToken} onRefreshed={setPool} />}
        {tab === 'tunnel' && <TunnelView />}
        {tab === 'api' && <ApiView authRequired={Boolean(config?.authRequired)} tunnelAddress={config ? config.tunnel?.address ?? null : undefined} />}
      </main>
    </div>
  )
}
