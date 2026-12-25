import { useRef, useState } from 'react'
import { DEMO_CATALOG } from '../data/catalog.ts'
import type { ProviderId, Source } from '../types.ts'
import { ServicePicker } from './ServicePicker.tsx'

interface Props {
  services: ProviderId[]
  onServices: (s: ProviderId[]) => void
  source: Source
  onSource: (s: Source) => void
  onImport: (file: File) => void
  onReset: () => void
  /** True while the live catalog is loading: the history can't be matched until it arrives, so import waits. */
  catalogLoading: boolean
}

export function Settings({ services, onServices, source, onSource, onImport, onReset, catalogLoading }: Props) {
  const [key, setKey] = useState(source.mode === 'tmdb' ? source.key : '')
  const keyInput = useRef<HTMLInputElement>(null)

  return (
    <div className="settings">
      <h2>Settings</h2>

      <section>
        <h3>Your services</h3>
        <ServicePicker value={services} onChange={onServices} />
      </section>

      <section>
        <h3>Catalog</h3>
        <div className="seg" role="radiogroup" aria-label="Catalog source">
          <button
            type="button"
            role="radio"
            aria-checked={source.mode === 'demo'}
            onClick={() => onSource({ mode: 'demo' })}
          >
            Demo catalog
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={source.mode === 'tmdb'}
            onClick={() => {
              // Live mode needs a key first: point at the box instead of doing nothing.
              if (key.trim()) onSource({ mode: 'tmdb', key: key.trim() })
              else keyInput.current?.focus()
            }}
          >
            Live from TMDB
          </button>
        </div>
        <p className="muted small">
          The demo has {DEMO_CATALOG.length} originals. For the live catalog, paste a free{' '}
          <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noopener noreferrer">
            TMDB API key or read token
          </a>
          . It’s kept in this browser and only sent to TMDB.
        </p>
        <form
          className="key-row"
          onSubmit={(e) => {
            e.preventDefault()
            if (key.trim()) onSource({ mode: 'tmdb', key: key.trim() })
          }}
        >
          <input
            ref={keyInput}
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="TMDB API key"
            aria-label="TMDB API key"
            value={key}
            onChange={(e) => setKey(e.target.value)}
          />
          <button type="submit" className="primary" disabled={!key.trim()}>
            Use live data
          </button>
        </form>
      </section>

      <section>
        <h3>Import Netflix history</h3>
        <p className="muted small">
          On Netflix, open Account → Profile → Viewing activity → Download all. Pick the CSV here; it’s read in your
          browser and never uploaded.
        </p>
        <label className="file-btn">
          Choose NetflixViewingHistory.csv
          <input
            type="file"
            accept=".csv,text/csv"
            disabled={catalogLoading}
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) onImport(f)
              e.target.value = ''
            }}
          />
        </label>
        {catalogLoading && (
          <p className="muted small">Import is available once the live catalog has loaded, so your shows can be matched to it.</p>
        )}
      </section>

      <section>
        <h3>Reset</h3>
        <button
          type="button"
          className="ghost danger"
          onClick={() => {
            if (confirm('Clear your likes, watchlist and history on this device?')) onReset()
          }}
        >
          Clear my data
        </button>
      </section>
    </div>
  )
}
