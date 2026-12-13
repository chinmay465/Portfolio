import { useEffect, useMemo, useState } from 'react'
import {
  AREAS,
  CUTS,
  NOW_LABEL,
  areaById,
  clock,
  duration,
  minutesOf,
  reminderAt,
  searchAreas,
  stateOf,
  type DemoCut,
  type Day,
} from './veejData'

type Tab = 'cuts' | 'areas' | 'settings'
const LEADS = [30, 60, 120] as const
type Lead = (typeof LEADS)[number]

const STATE_LABEL = { upcoming: 'Upcoming', on: 'On now', over: 'Over' } as const

function Bolt() {
  return (
    <svg className="vd-bolt" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M13 2 4 14h6l-1 8 9-12h-6z" />
    </svg>
  )
}

/**
 * Veej's three screens, working, on made-up notices: planned cuts for the areas
 * you pick, reminders before they start, and settings. The clock stands at 8:15 AM.
 */
export default function VeejDemo({ reduced }: { reduced: boolean }) {
  const [tab, setTab] = useState<Tab>('cuts')
  const [day, setDay] = useState<Day>('today')
  const [saved, setSaved] = useState<string[]>(['kothrud', 'wakad'])
  const [reminders, setReminders] = useState<string[]>([])
  const [autoRemind, setAutoRemind] = useState(false)
  const [lead, setLead] = useState<Lead>(60)
  const [query, setQuery] = useState('')
  const [showOthers, setShowOthers] = useState(false)
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 3200)
    return () => clearTimeout(t)
  }, [toast])

  const hitsOf = (cut: DemoCut) => cut.areas.filter((a) => saved.includes(a))
  const dayCuts = (d: Day) => CUTS.filter((c) => c.day === d).sort((a, b) => minutesOf(a.start) - minutesOf(b.start))
  const mine = (d: Day) => dayCuts(d).filter((c) => hitsOf(c).length > 0)
  const others = dayCuts(day).filter((c) => hitsOf(c).length === 0)

  // With automatic reminders on, every upcoming cut in a saved area has one.
  const autoSet = useMemo(
    () => (autoRemind ? CUTS.filter((c) => c.areas.some((a) => saved.includes(a)) && reminderAt(c, lead) !== null).map((c) => c.id) : []),
    [autoRemind, saved, lead],
  )
  const hasReminder = (id: string) => reminders.includes(id) || autoSet.includes(id)

  const toggleReminder = (cut: DemoCut) => {
    if (hasReminder(cut.id)) {
      if (autoSet.includes(cut.id)) {
        setToast('Automatic reminders are on. You can turn them off in Settings.')
        return
      }
      setReminders((r) => r.filter((id) => id !== cut.id))
      setToast('Reminder removed')
      return
    }
    const at = reminderAt(cut, lead)
    if (at === null) {
      setToast(stateOf(cut) === 'upcoming' ? `It starts in less than ${lead} minutes.` : 'This cut has already started.')
      return
    }
    setReminders((r) => [...r, cut.id])
    setToast(`I'll remind you at ${clock(at)}${at >= 1440 ? ' tomorrow' : ''}`)
  }

  const toggleArea = (id: string) => {
    setSaved((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  }

  const card = (cut: DemoCut) => {
    const hits = hitsOf(cut)
    const state = stateOf(cut)
    const window = `${clock(minutesOf(cut.start))} to ${clock(minutesOf(cut.end))}`
    const on = hasReminder(cut.id)
    return (
      <li key={cut.id} className={`vd-card vd-${state}`} aria-label={`${window}, ${cut.areas.map((a) => areaById(a)?.name).join(', ')}`}>
        <div className="vd-card-top">
          <strong className="vd-window">{window}</strong>
          <span className="vd-state">{cut.day === 'today' ? STATE_LABEL[state] : 'Tomorrow'}</span>
        </div>
        <p className="vd-dur">{duration(cut)} without power</p>
        <ul className="vd-hits" aria-label="Areas">
          {cut.areas.map((a) => (
            <li key={a} className={hits.includes(a) ? 'mine' : undefined}>
              {areaById(a)?.name}
            </li>
          ))}
        </ul>
        <p className="vd-title" lang={cut.marathi ? 'mr' : undefined}>
          {cut.title}
        </p>
        <div className="vd-card-foot">
          <span className="vd-source">{cut.source}</span>
          {state === 'upcoming' && (
            <button type="button" className={`vd-remind${on ? ' on' : ''}`} aria-pressed={on} onClick={() => toggleReminder(cut)}>
              {on ? 'Reminder on' : 'Remind me'}
            </button>
          )}
        </div>
      </li>
    )
  }

  const savedAreas = saved.map(areaById).filter((a) => a !== undefined)
  const cutsScreen = (
    <>
      <div className="vd-head">
        <span className="vd-word">
          <Bolt />
          Veej
        </span>
        <span className="vd-sub">Planned power cuts, Pune and PCMC</span>
      </div>
      <div className="vd-seg" role="group" aria-label="Day">
        {(['today', 'tomorrow'] as const).map((d) => (
          <button key={d} type="button" aria-pressed={day === d} onClick={() => setDay(d)}>
            {d === 'today' ? 'Today' : 'Tomorrow'} <span>{mine(d).length}</span>
          </button>
        ))}
      </div>
      {saved.length === 0 ? (
        <div className="vd-empty">
          <p>Pick your areas to see the cuts that reach you.</p>
          <button type="button" className="vd-primary" onClick={() => setTab('areas')}>
            Pick areas
          </button>
        </div>
      ) : (
        <>
          <h3 className="vd-h">In your areas</h3>
          {mine(day).length ? (
            <ul className="vd-list">{mine(day).map(card)}</ul>
          ) : (
            <p className="vd-none">No planned cuts {day} in {savedAreas.map((a) => a.name).join(', ')}.</p>
          )}
        </>
      )}
      {others.length > 0 && (
        <>
          <button type="button" className="vd-more" aria-expanded={showOthers} onClick={() => setShowOthers((v) => !v)}>
            Elsewhere in Pune ({others.length})
          </button>
          {showOthers && <ul className="vd-list">{others.map(card)}</ul>}
        </>
      )}
      <p className="vd-foot">Made-up notices for the demo. Updated {NOW_LABEL} AM.</p>
    </>
  )

  const found = searchAreas(query)
  const areasScreen = (
    <>
      <h3 className="vd-title-lg">My areas</h3>
      {savedAreas.length > 0 && (
        <ul className="vd-chips" aria-label="Saved areas">
          {savedAreas.map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => toggleArea(a.id)} aria-label={`Remove ${a.name}`}>
                {a.name} <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        className="vd-search"
        type="search"
        placeholder="Search in English or मराठी"
        aria-label="Search areas"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul className="vd-areas">
        {found.map((a) => (
          <li key={a.id}>
            <label>
              <input type="checkbox" checked={saved.includes(a.id)} onChange={() => toggleArea(a.id)} />
              <span className="vd-area-name">
                {a.name} <span lang="mr">{a.mr}</span>
              </span>
              <span className="vd-area-city">{a.city}</span>
            </label>
          </li>
        ))}
        {found.length === 0 && <li className="vd-none">No area matches “{query}”.</li>}
      </ul>
      <p className="vd-foot">
        {AREAS.length} areas in the demo. The app knows about a hundred, and you can add your own.
      </p>
    </>
  )

  const settingsScreen = (
    <>
      <h3 className="vd-title-lg">Settings</h3>
      <label className="vd-row">
        <span>
          Remind me before every cut in my areas
          <small>Reminders are local notifications on your phone.</small>
        </span>
        <input type="checkbox" role="switch" checked={autoRemind} onChange={(e) => setAutoRemind(e.target.checked)} />
      </label>
      <div className="vd-row vd-row-col">
        <span id="vd-lead">How early</span>
        <div className="vd-seg" role="group" aria-labelledby="vd-lead">
          {LEADS.map((l) => (
            <button key={l} type="button" aria-pressed={lead === l} onClick={() => setLead(l)}>
              {l < 60 ? `${l} min` : `${l / 60} h`}
            </button>
          ))}
        </div>
      </div>
      <div className="vd-row vd-row-col">
        <span>Sources</span>
        <small>MSEDCL planned-cut notices as reported by Free Press Journal and Punekar News, in English and Marathi.</small>
      </div>
    </>
  )

  return (
    <div className="vd" role="region" aria-label="Veej, interactive demo with made-up notices" data-reduced={reduced}>
      <div className="vd-phone">
        <div className="vd-screen">
          <div className="vd-status" aria-hidden="true">
            <span>{NOW_LABEL}</span>
            <span>4G · 72%</span>
          </div>
          <div className="vd-scroll" key={tab}>
            {tab === 'cuts' ? cutsScreen : tab === 'areas' ? areasScreen : settingsScreen}
          </div>
          <p className="vd-toast" role="status">
            {toast}
          </p>
          <nav className="vd-tabs" aria-label="Veej">
            {(
              [
                ['cuts', 'Cuts'],
                ['areas', 'My areas'],
                ['settings', 'Settings'],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </nav>
        </div>
      </div>
    </div>
  )
}
