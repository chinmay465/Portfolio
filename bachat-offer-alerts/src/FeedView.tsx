import { useMemo, useState } from 'react'
import { CHEAP_UNDER, isNow, isUnderPrice, matchDeal } from '../shared/deal.ts'
import { isExtraordinary } from '../shared/discount.ts'
import { PLATFORMS } from '../shared/types.ts'
import type { PlatformId, Settings } from '../shared/types.ts'
import type { FeedDeal } from './api.ts'
import DealCard from './DealCard.tsx'

const MINS = [0, 40, 60, 80, 90]

interface Props {
  deals: FeedDeal[]
  settings: Settings
  now: number
  /** No offers from the server yet. */
  loading: boolean
  /** A check of the sources is running. */
  checking: boolean
}

export default function FeedView({ deals, settings, now, loading, checking }: Props) {
  const [age, setAge] = useState<'now' | 'earlier' | 'cheap'>('now')
  const [onlyMatches, setOnlyMatches] = useState(false)
  const [min, setMin] = useState(0)
  const [store, setStore] = useState<PlatformId | null>(null)
  const hour = new Date(now).getHours()

  const rows = useMemo(
    () => deals.map((d) => ({ d, m: matchDeal(d, settings, now, hour), fresh: isNow(d, settings.nowHours, now), cheap: isUnderPrice(d) })),
    [deals, settings, now, hour],
  )
  const inAge = rows.filter((r) => (age === 'cheap' ? r.cheap : age === 'now' ? r.fresh : !r.fresh))
  const counts = new Map<PlatformId, number>()
  for (const r of inAge) counts.set(r.d.platform, (counts.get(r.d.platform) ?? 0) + 1)
  const shown = inAge
    .filter((r) => !onlyMatches || r.m.matches)
    .filter((r) => (r.d.percent ?? 0) >= min || (min > 0 && r.d.priceError))
    .filter((r) => !store || r.d.platform === store)
    .sort((a, b) => Number(isExtraordinary(b.d, settings.extraordinary.threshold)) - Number(isExtraordinary(a.d, settings.extraordinary.threshold)) || Date.parse(b.d.postedAt) - Date.parse(a.d.postedAt))
  const wowNow = rows.filter((r) => r.fresh && isExtraordinary(r.d, settings.extraordinary.threshold)).length
  const nowCount = rows.filter((r) => r.fresh).length
  const cheapCount = rows.filter((r) => r.cheap).length
  const filtered = onlyMatches || min > 0 || store !== null
  const clearFilters = () => {
    setOnlyMatches(false)
    setMin(0)
    setStore(null)
  }
  const empty = loading
    ? { title: 'Loading offers…', hint: 'The first load after a quiet spell can take up to a minute.' }
    : checking
      ? { title: 'Checking the deal channels…', hint: 'This can take up to half a minute.' }
      : age === 'cheap'
        ? { title: `Nothing under ₹${CHEAP_UNDER} right now`, hint: 'Tap Check now to look again.' }
        : age === 'now'
          ? { title: `Nothing posted in the last ${settings.nowHours} h`, hint: 'Tap Check now, or look at Earlier.' }
          : { title: 'No earlier offers', hint: 'Offers from the last three days show here.' }

  return (
    <section aria-label="Offers">
      {wowNow > 0 && (
        <div className="wow" role="status">
          <span className="siren" aria-hidden="true">🚨</span>
          <span>
            <b>{wowNow} extraordinary {wowNow === 1 ? 'deal' : 'deals'}</b> right now ({settings.extraordinary.threshold}%+ off or a price error). They go fast.
          </span>
        </div>
      )}
      <div className="seg" role="group" aria-label="When posted">
        <button aria-pressed={age === 'now'} onClick={() => setAge('now')}>
          Now<em>{nowCount}</em>
        </button>
        <button aria-pressed={age === 'earlier'} onClick={() => setAge('earlier')}>
          Earlier<em>{rows.length - nowCount}</em>
        </button>
        <button aria-pressed={age === 'cheap'} onClick={() => setAge('cheap')}>
          Under ₹{CHEAP_UNDER}<em>{cheapCount}</em>
        </button>
      </div>
      <div className="filters">
        <div className="row">
          <div className="chips" role="group" aria-label="Minimum discount">
            {MINS.map((m) => (
              <button key={m} className="chip" aria-pressed={min === m} onClick={() => setMin(m)}>
                {m === 0 ? 'Any %' : `${m}%+`}
              </button>
            ))}
          </div>
          <label className="toggle">
            <input type="checkbox" checked={onlyMatches} onChange={(e) => setOnlyMatches(e.target.checked)} />
            Only my alerts
          </label>
        </div>
        <div className="chips" role="group" aria-label="Store">
          <button className="chip" aria-pressed={store === null} onClick={() => setStore(null)}>
            All stores
          </button>
          {/* The chosen store stays listed even when this tab has none, so it can be cleared. */}
          {PLATFORMS.filter((p) => counts.get(p.id) || p.id === store).map((p) => (
            <button
              key={p.id}
              className="chip"
              style={{ '--c': p.color } as React.CSSProperties}
              aria-pressed={store === p.id}
              onClick={() => setStore(store === p.id ? null : p.id)}
            >
              <i />
              {p.id === 'other' ? 'Other' : p.name}
              <small>{counts.get(p.id) ?? 0}</small>
            </button>
          ))}
        </div>
      </div>
      {shown.length ? (
        <ul className="deals">
          {shown.map(({ d, m }) => (
            <DealCard key={d.id} deal={d} match={m} threshold={settings.extraordinary.threshold} now={now} />
          ))}
        </ul>
      ) : (
        <div className="empty" role="status">
          {inAge.length && filtered ? (
            <>
              <strong>No offers match these filters</strong>
              <button className="btn" onClick={clearFilters}>
                Clear filters
              </button>
            </>
          ) : (
            <>
              <strong>{empty.title}</strong>
              {empty.hint}
            </>
          )}
        </div>
      )}
    </section>
  )
}
