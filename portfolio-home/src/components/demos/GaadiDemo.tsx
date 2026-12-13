import { useEffect, useState } from 'react'
import {
  CHECK_DROP,
  CHECK_NEW,
  DEFAULT_SEARCH,
  LAST_CHECK_MINUTES,
  LISTINGS,
  NEW_HOURS,
  SITES,
  ago,
  fairPrice,
  formatKm,
  formatPrice,
  initialAlerts,
  matches,
  rowsFor,
  siteName,
  type DemoAlert,
  type DemoListing,
  type DemoSearch,
  type Fair,
  type Row,
} from './gaadiData'

type Tab = 'listings' | 'search' | 'alerts'
type Sort = 'new' | 'cheap' | 'deal'

const SORTS: [Sort, string][] = [
  ['new', 'Newest'],
  ['cheap', 'Cheapest'],
  ['deal', 'Best deal'],
]
const BUDGETS = [500_000, 600_000, 700_000]
const KMS: (number | undefined)[] = [60_000, 80_000, undefined]
const YEARS = [2014, 2016, 2018]

const VERDICT = { good: 'Good price', fair: 'Fair price', high: 'High price' } as const

function hint(f: Fair): string {
  if (f.diffPct === 0) return `${VERDICT[f.verdict]} · in line with similar`
  return `${VERDICT[f.verdict]} · ${Math.abs(f.diffPct)}% ${f.diffPct < 0 ? 'under' : 'over'} similar`
}

function Radar() {
  return (
    <svg className="gd-logo" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 12 19 6" />
    </svg>
  )
}

/**
 * Gaadi Radar's three screens, working, on made-up listings: one saved search run across the
 * listing sites, the same car on two sites shown once, alerts for new listings and price drops.
 */
export default function GaadiDemo({ reduced }: { reduced: boolean }) {
  const [tab, setTab] = useState<Tab>('listings')
  const [search, setSearch] = useState<DemoSearch>(DEFAULT_SEARCH)
  const [listings, setListings] = useState<DemoListing[]>(LISTINGS)
  const [alerts, setAlerts] = useState<DemoAlert[]>(() => initialAlerts(LISTINGS))
  const [unread, setUnread] = useState(0)
  const [sort, setSort] = useState<Sort>('new')
  const [checked, setChecked] = useState(false)
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 3200)
    return () => clearTimeout(t)
  }, [toast])

  const rows = rowsFor(listings, search)
  const mains = rows.map((r) => r.main)
  const fair = new Map(mains.map((l) => [l.id, fairPrice(l, mains)]))
  const sorted = [...rows].sort((a, b) => {
    if (sort === 'cheap') return a.main.price - b.main.price
    if (sort === 'deal') return (fair.get(a.main.id)?.diffPct ?? 999) - (fair.get(b.main.id)?.diffPct ?? 999)
    return a.main.seenHoursAgo - b.main.seenHoursAgo
  })

  const go = (t: Tab) => {
    setTab(t)
    if (t === 'alerts') setUnread(0)
  }

  const checkNow = () => {
    if (checked) {
      setToast('Nothing new since the last check.')
      return
    }
    setChecked(true)
    const before = listings.find((l) => l.id === CHECK_DROP.id)
    const dropped = before ? { ...before, was: before.price, price: CHECK_DROP.price, droppedHoursAgo: 0 } : undefined
    const next = [CHECK_NEW, ...listings.map((l) => (dropped && l.id === dropped.id ? dropped : l))]
    setListings(next)
    const fresh: DemoAlert[] = []
    if (matches(CHECK_NEW, search)) fresh.push({ id: `new:${CHECK_NEW.id}`, type: 'new', listing: CHECK_NEW, hoursAgo: 0 })
    if (dropped && matches(dropped, search)) fresh.push({ id: `drop:${dropped.id}`, type: 'drop', listing: dropped, hoursAgo: 0 })
    setAlerts((a) => [...fresh, ...a])
    setUnread((n) => n + fresh.length)
    const parts = [fresh.some((a) => a.type === 'new') && '1 new listing', fresh.some((a) => a.type === 'drop') && '1 price drop'].filter(Boolean)
    setToast(parts.length ? `${parts.join(' and ')}, sent to Alerts` : 'Nothing new for this search.')
  }

  const toggleSite = (id: (typeof SITES)[number]['id']) => {
    const on = search.sites.includes(id)
    if (on && search.sites.length === 1) {
      setToast('Keep at least one site on.')
      return
    }
    setSearch((s) => ({ ...s, sites: on ? s.sites.filter((x) => x !== id) : [...s.sites, id] }))
  }

  const card = ({ main: l, also }: Row) => {
    const f = fair.get(l.id)
    const isNew = l.seenHoursAgo <= NEW_HOURS
    return (
      <li key={l.id} className="gd-card" aria-label={`${l.title}, ${formatPrice(l.price)}`}>
        <div className="gd-card-top">
          <strong className="gd-name">{l.title}</strong>
          <span className="gd-price">{formatPrice(l.price)}</span>
        </div>
        <p className="gd-meta">
          {l.year} · {formatKm(l.km)} · {l.fuel} · {l.locality}
        </p>
        <div className="gd-tags">
          {isNew && <span className="gd-tag gd-new">New</span>}
          {l.was !== undefined && <span className="gd-tag gd-drop">Down {formatPrice(l.was - l.price)}</span>}
          {f && <span className={`gd-tag gd-${f.verdict}`}>{hint(f)}</span>}
        </div>
        {also.length > 0 && (
          <p className="gd-also">Also on {also.map((a) => `${siteName(a.site)} at ${formatPrice(a.price)}`).join(', ')}</p>
        )}
        <div className="gd-card-foot">
          <span className="gd-source">
            {siteName(l.site)} · seen {ago(l.seenHoursAgo)}
          </span>
          <button type="button" className="gd-open" onClick={() => setToast(`In the app this opens the listing on ${siteName(l.site)}.`)}>
            Open
          </button>
        </div>
      </li>
    )
  }

  const listingsScreen = (
    <>
      <div className="gd-head">
        <span className="gd-word">
          <Radar />
          Gaadi Radar
        </span>
        <span className="gd-sub">
          Maruti Swift in Pune · up to {formatPrice(search.maxPrice)}
        </span>
      </div>
      <div className="gd-bar">
        <span className="gd-summary">
          Checked {checked ? 'just now' : `${LAST_CHECK_MINUTES} min ago`} · {rows.length} vehicles · {search.sites.length} sites
        </span>
        <button type="button" className="gd-primary" onClick={checkNow}>
          Check now
        </button>
      </div>
      <div className="gd-seg" role="group" aria-label="Sort">
        {SORTS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={sort === id} onClick={() => setSort(id)}>
            {label}
          </button>
        ))}
      </div>
      {sorted.length ? (
        <ul className="gd-list">{sorted.map(card)}</ul>
      ) : (
        <div className="gd-empty">
          <p>No listings fit this search. Try a bigger budget or more km.</p>
          <button type="button" className="gd-primary" onClick={() => go('search')}>
            Change search
          </button>
        </div>
      )}
      <p className="gd-foot">Made-up listings for the demo.</p>
    </>
  )

  const seg = <T,>(label: string, values: T[], current: T, text: (v: T) => string, set: (v: T) => void) => (
    <div className="gd-row gd-row-col">
      <span id={`gd-${label}`}>{label}</span>
      <div className="gd-seg" role="group" aria-labelledby={`gd-${label}`}>
        {values.map((v) => (
          <button key={text(v)} type="button" aria-pressed={current === v} onClick={() => set(v)}>
            {text(v)}
          </button>
        ))}
      </div>
    </div>
  )

  const searchScreen = (
    <>
      <h3 className="gd-title-lg">Search</h3>
      <div className="gd-row">
        <span>
          Maruti Swift, Pune
          <small>The app has 26 car and 13 bike models, and 6 cities.</small>
        </span>
      </div>
      {seg('Budget', BUDGETS, search.maxPrice, (v) => `Up to ${formatPrice(v)}`, (v) => setSearch((s) => ({ ...s, maxPrice: v })))}
      {seg('Km', KMS, search.maxKm, (v) => (v === undefined ? 'Any' : `${v / 1000}k`), (v) => setSearch((s) => ({ ...s, maxKm: v })))}
      {seg('From year', YEARS, search.minYear, String, (v) => setSearch((s) => ({ ...s, minYear: v })))}
      <div className="gd-row gd-row-col">
        <span>Sites</span>
        <ul className="gd-sites">
          {SITES.map((s) => (
            <li key={s.id}>
              <label>
                <input type="checkbox" checked={search.sites.includes(s.id)} onChange={() => toggleSite(s.id)} />
                {s.name}
              </label>
            </li>
          ))}
        </ul>
      </div>
      <p className="gd-foot">
        {rows.length} vehicles fit, from {listings.filter((l) => matches(l, search)).length} listings.
      </p>
    </>
  )

  const alertsScreen = (
    <>
      <h3 className="gd-title-lg">Alerts</h3>
      <p className="gd-note">Checked every hour in the background. A site's first answer only sets what's already there.</p>
      {alerts.length ? (
        <ul className="gd-list">
          {alerts.map((a) => (
            <li key={a.id} className={`gd-alert gd-alert-${a.type}`} aria-label={`${a.type === 'new' ? 'New listing' : 'Price drop'}: ${a.listing.title}`}>
              <span className="gd-alert-kind">{a.type === 'new' ? 'New listing' : 'Price drop'}</span>
              <strong>{a.listing.title}</strong>
              <span className="gd-alert-price">
                {a.type === 'drop' && a.listing.was !== undefined ? `${formatPrice(a.listing.was)} to ${formatPrice(a.listing.price)}` : formatPrice(a.listing.price)}
              </span>
              <span className="gd-source">
                {siteName(a.listing.site)} · {ago(a.hoursAgo)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="gd-none">No alerts yet.</p>
      )}
    </>
  )

  return (
    <div className="gd" role="region" aria-label="Gaadi Radar, interactive demo with made-up listings" data-reduced={reduced}>
      <div className="gd-phone">
        <div className="gd-screen">
          <div className="gd-status" aria-hidden="true">
            <span>9:41</span>
            <span>4G · 80%</span>
          </div>
          <div className="gd-scroll" key={tab}>
            {tab === 'listings' ? listingsScreen : tab === 'search' ? searchScreen : alertsScreen}
          </div>
          <p className="gd-toast" role="status">
            {toast}
          </p>
          <nav className="gd-tabs" aria-label="Gaadi Radar">
            {(
              [
                ['listings', 'Listings'],
                ['search', 'Search'],
                ['alerts', 'Alerts'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-current={tab === id ? 'page' : undefined}
                aria-label={id === 'alerts' && unread > 0 ? `${label}, ${unread} new` : undefined}
                onClick={() => go(id)}
              >
                {label}
                {id === 'alerts' && unread > 0 && (
                  <span className="gd-badge" aria-hidden="true">
                    {unread}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>
      </div>
    </div>
  )
}
