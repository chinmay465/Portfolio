import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { searchIndex, type Hit } from '../lib/search.ts'

export default function Search({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const hits = useMemo(() => searchIndex(query), [query])

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    input.current?.focus()
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
      previous?.focus?.()
    }
  }, [])

  const open = (hit: Hit) => {
    onClose()
    if (hit.external) window.open(hit.href, '_blank', 'noopener,noreferrer')
    else navigate(hit.href)
  }

  return (
    <div className="search-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="search-dialog" role="dialog" aria-modal="true" aria-label="Search the course">
        <div className="search-input-row">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          <input
            ref={input}
            type="search"
            value={query}
            placeholder="Search modules, weeks, links, interview questions…"
            aria-label="Search"
            aria-controls="search-results"
            aria-activedescendant={hits[active] ? `hit-${active}` : undefined}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
              else if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActive((a) => Math.min(a + 1, hits.length - 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActive((a) => Math.max(a - 1, 0))
              } else if (e.key === 'Enter' && hits[active]) open(hits[active])
            }}
          />
          <button type="button" className="btn btn-small" onClick={onClose}>
            Close
          </button>
        </div>
        <ul id="search-results" className="search-results" role="listbox" aria-label="Results">
          {query && hits.length === 0 && <li className="search-empty">Nothing matches “{query}”.</li>}
          {!query && <li className="search-empty">Try “webhooks”, “evals”, “MCP”, “decomposition” or “Razorpay”.</li>}
          {hits.map((hit, i) => (
            <li
              key={`${hit.kind}-${hit.href}-${i}`}
              id={`hit-${i}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'is-active' : undefined}
              onMouseEnter={() => setActive(i)}
              onClick={() => open(hit)}
            >
              <span className="hit-kind">{hit.kind}</span>
              <span className="hit-title">{hit.title}</span>
              <span className="hit-detail">{hit.detail}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
