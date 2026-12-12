import { useEffect, useId, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { DEFAULT_LIMITS, getCapabilities } from '../lib/api.ts'
import type { Mode, SourceSpec, StartBody } from '../lib/types.ts'

interface Props {
  running: boolean
  pending: 'starting' | 'stopping' | null
  /** The live feed is connected; starting without it would lose matches. */
  connected: boolean
  notice: string
  onStart: (body: StartBody, accessToken?: string) => void
  onStop: () => void
}

function splitKeywords(raw: string): string[] {
  return raw.split(',').map((s) => s.trim()).filter(Boolean)
}

/** Add `parts` to `list`, skipping case-insensitive duplicates. */
function merge(list: string[], parts: string[]): string[] {
  const next = [...list]
  for (const p of parts) {
    if (!next.some((k) => k.toLowerCase() === p.toLowerCase())) next.push(p)
  }
  return next
}

export default function Controls({ running, pending, connected, notice, onStart, onStop }: Props) {
  const ids = useId()
  const [keywords, setKeywords] = useState<string[]>([])
  const [draft, setDraft] = useState('')
  const [mode, setMode] = useState<Mode>('any')
  const [wholeWord, setWholeWord] = useState(false)
  const [caseSensitive, setCaseSensitive] = useState(false)
  const [intervalText, setIntervalText] = useState('8')
  const [useMock, setUseMock] = useState(true)
  const [usePastebin, setUsePastebin] = useState(false)
  const [htmlName, setHtmlName] = useState('')
  const [htmlArchive, setHtmlArchive] = useState('')
  const [htmlLink, setHtmlLink] = useState('')
  const [htmlContent, setHtmlContent] = useState('')
  const [htmlViaSetu, setHtmlViaSetu] = useState(false)
  const [htmlToken, setHtmlToken] = useState('')
  const [setuAvailable, setSetuAvailable] = useState(false)
  const [htmlAvailable, setHtmlAvailable] = useState(false)
  // The server's limits, so mistakes show up before Start. Defaults until it answers.
  const [limits, setLimits] = useState(DEFAULT_LIMITS)
  const [localNotice, setLocalNotice] = useState('')

  useEffect(() => {
    getCapabilities()
      .then((c) => {
        setSetuAvailable(c.setu)
        setHtmlAvailable(c.htmlSources)
        setLimits(c.limits)
      })
      .catch(() => {
        setSetuAvailable(false)
        setHtmlAvailable(false)
      })
  }, [])

  const maxKeywords = limits.keywords
  const maxKeywordLength = limits.keywordLength
  const minIntervalS = Math.ceil(limits.minIntervalMs / 1000)
  const maxIntervalS = Math.floor(limits.maxIntervalMs / 1000)
  const minHtmlIntervalS = Math.ceil(limits.minHtmlIntervalMs / 1000)
  // A custom HTML source downloads real pages, so the server polls it no faster than this.
  const htmlFilled = [htmlName, htmlArchive, htmlLink].every((v) => v.trim())
  const minInterval = htmlFilled ? Math.max(minIntervalS, minHtmlIntervalS) : minIntervalS

  const locked = running || pending !== null
  const htmlOff = locked || !htmlAvailable

  /** Check keywords against the limits; returns a message, or '' when fine. */
  function problemWith(list: string[]): string {
    const long = list.find((k) => k.length > maxKeywordLength)
    if (long) return `Keywords can be at most ${maxKeywordLength} characters.`
    if (list.length > maxKeywords) return `Use at most ${maxKeywords} keywords.`
    return ''
  }

  /** Turn the text box into chips. Returns the new list, or null when it breaks a limit. */
  function commitDraft(): string[] | null {
    const next = merge(keywords, splitKeywords(draft))
    const problem = problemWith(next)
    if (problem) {
      setLocalNotice(problem)
      return null
    }
    setLocalNotice('')
    setKeywords(next)
    setDraft('')
    return next
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      commitDraft()
    } else if (e.key === 'Backspace' && !draft && keywords.length) {
      setKeywords((prev) => prev.slice(0, -1))
    }
  }

  function collectSources(): SourceSpec[] | string {
    const sources: SourceSpec[] = []
    if (useMock) sources.push({ type: 'mock' })
    if (usePastebin) sources.push({ type: 'pastebin' })
    const html = [htmlName, htmlArchive, htmlLink].map((s) => s.trim())
    if (html.every(Boolean)) {
      sources.push({
        type: 'html',
        options: {
          name: html[0],
          archiveUrl: html[1],
          linkSelector: html[2],
          contentSelector: htmlContent.trim() || 'body',
          viaSetu: htmlViaSetu,
        },
      })
    } else if (html.some(Boolean) || htmlContent.trim()) {
      return 'The custom HTML source needs a name, an archive URL and a link selector.'
    }
    return sources
  }

  function start() {
    const kw = draft.trim() ? commitDraft() : keywords
    if (!kw) return // the notice says which limit
    if (!kw.length) {
      setLocalNotice('Add at least one keyword.')
      return
    }
    const sources = collectSources()
    if (typeof sources === 'string') {
      setLocalNotice(sources)
      return
    }
    if (!sources.length) {
      setLocalNotice('Select at least one source.')
      return
    }
    const parsed = intervalText.trim() ? Number(intervalText) : NaN
    const intervalSec = Number.isFinite(parsed) ? Math.min(maxIntervalS, Math.max(minInterval, Math.round(parsed))) : Math.max(minInterval, 8)
    setIntervalText(String(intervalSec))
    setLocalNotice('')
    const body: StartBody = {
      keywords: kw,
      mode,
      intervalMs: intervalSec * 1000,
      sources,
      matchOptions: { wholeWord, caseSensitive },
    }
    onStart(body, htmlToken.trim() || undefined)
  }

  const kwInput = `${ids}-keywords`
  const kwHint = `${ids}-keywords-hint`
  const intervalHint = `${ids}-interval-hint`
  const tokenHint = `${ids}-token-hint`

  return (
    <section className="panel controls" aria-label="Monitor settings">
      <div className="field">
        <label className="field-label" htmlFor={kwInput}>
          Keywords
        </label>
        {keywords.length > 0 && (
          <ul className="chips" aria-label="Keywords to watch">
            {keywords.map((kw) => (
              <li className="chip" key={kw}>
                {kw}
                <button
                  type="button"
                  aria-label={`Remove keyword ${kw}`}
                  disabled={locked}
                  onClick={() => setKeywords((prev) => prev.filter((k) => k !== kw))}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        <input
          id={kwInput}
          type="text"
          placeholder="e.g. acme, acme.com"
          autoComplete="off"
          value={draft}
          disabled={locked}
          aria-describedby={kwHint}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <small id={kwHint}>Press Enter or a comma to add one. Every keyword is checked against every paste.</small>
      </div>

      <fieldset className="field">
        <legend className="field-label">Match when a paste has</legend>
        <label className="radio">
          <input type="radio" name={`${ids}-mode`} checked={mode === 'any'} disabled={locked} onChange={() => setMode('any')} />
          Any of the keywords
        </label>
        <label className="radio">
          <input type="radio" name={`${ids}-mode`} checked={mode === 'all'} disabled={locked} onChange={() => setMode('all')} />
          All of the keywords
        </label>
        <div className="inline">
          <label className="check">
            <input type="checkbox" checked={wholeWord} disabled={locked} onChange={(e) => setWholeWord(e.target.checked)} />
            Whole word
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={caseSensitive}
              disabled={locked}
              onChange={(e) => setCaseSensitive(e.target.checked)}
            />
            Case sensitive
          </label>
        </div>
      </fieldset>

      <div className="field">
        <label className="field-label" htmlFor={`${ids}-interval`}>
          Check every (seconds)
        </label>
        <input
          id={`${ids}-interval`}
          type="number"
          inputMode="numeric"
          min={minInterval}
          max={maxIntervalS}
          value={intervalText}
          disabled={locked}
          aria-describedby={intervalHint}
          onChange={(e) => setIntervalText(e.target.value)}
        />
        <small id={intervalHint}>
          {minIntervalS} to {maxIntervalS}; at least {minHtmlIntervalS} with a custom HTML source. Keep it slow for real sites.
        </small>
      </div>

      <fieldset className="field">
        <legend className="field-label">Sources</legend>
        <label className="check">
          <input type="checkbox" checked={useMock} disabled={locked} onChange={(e) => setUseMock(e.target.checked)} />
          Mock (synthetic demo data)
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={usePastebin}
            disabled={locked}
            onChange={(e) => setUsePastebin(e.target.checked)}
          />
          Pastebin (PRO scraping API only)
        </label>
      </fieldset>

      <details className="field advanced">
        <summary>Custom HTML source</summary>
        <small id={tokenHint}>
          {htmlAvailable
            ? 'Needs the access token set as SHODH_TOKEN on the Shodh server.'
            : 'Turned off on this server. Set SHODH_TOKEN on the Shodh server to enable it.'}
        </small>
        <label className="field">
          <span className="field-label">Access token</span>
          <input
            type="password"
            autoComplete="off"
            value={htmlToken}
            disabled={htmlOff}
            aria-describedby={tokenHint}
            onChange={(e) => setHtmlToken(e.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">Name</span>
          <input type="text" placeholder="mysite" maxLength={40} value={htmlName} disabled={htmlOff} onChange={(e) => setHtmlName(e.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">Archive URL</span>
          <input type="url" placeholder="https://example.com/recent" value={htmlArchive} disabled={htmlOff} onChange={(e) => setHtmlArchive(e.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">Link selector</span>
          <input type="text" placeholder="a.paste-link" value={htmlLink} disabled={htmlOff} onChange={(e) => setHtmlLink(e.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">Content selector (optional)</span>
          <input type="text" placeholder="pre (default: body)" value={htmlContent} disabled={htmlOff} onChange={(e) => setHtmlContent(e.target.value)} />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={htmlViaSetu}
            disabled={htmlOff || !setuAvailable}
            onChange={(e) => setHtmlViaSetu(e.target.checked)}
          />
          Route through Setu proxies
        </label>
        <small>
          {setuAvailable
            ? 'Fetches archive and item pages from rotating free proxies instead of this server’s IP.'
            : 'Unavailable here: set SETU_URL (and SETU_TOKEN) on the Shodh server to enable it.'}
        </small>
        <small>Only use on sites whose terms and robots.txt allow it.</small>
      </details>

      <div className="actions">
        <button type="button" className="btn primary" disabled={locked || !connected} onClick={start}>
          {pending === 'starting' ? 'Starting…' : 'Start'}
        </button>
        <button type="button" className="btn" disabled={!running || pending !== null} onClick={onStop}>
          {pending === 'stopping' ? 'Stopping…' : 'Stop'}
        </button>
      </div>

      <p className="notice" role="status">
        {notice || localNotice}
      </p>
    </section>
  )
}
