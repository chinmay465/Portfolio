import type { IssueDate, Lang } from '../data/papers'

const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९']

export function toDevanagari(value: number | string): string {
  return String(value).replace(/[0-9]/g, (d) => DEVANAGARI_DIGITS[Number(d)])
}

export function num(value: number, lang: Lang): string {
  return lang === 'mr' ? toDevanagari(value) : String(value)
}

const MONTHS_MR = ['जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून', 'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर']
const DAYS_MR = ['रविवार', 'सोमवार', 'मंगळवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार']
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export interface DateParts {
  weekday: string
  date: string
}

/** Weekday and long date for a calendar date (the header passes today's IST date). */
export function formatDate({ y: year, m, d: day }: IssueDate, lang: Lang): DateParts {
  // Weekday from the calendar date itself, so the device's time zone can't shift it.
  const weekday = new Date(Date.UTC(year, m - 1, day)).getUTCDay()
  if (lang === 'mr') {
    return {
      weekday: DAYS_MR[weekday],
      date: `${toDevanagari(day)} ${MONTHS_MR[m - 1]} ${toDevanagari(year)}`,
    }
  }
  return { weekday: DAYS_EN[weekday], date: `${day} ${MONTHS_EN[m - 1]} ${year}` }
}

const MONTHS_EN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "१७ नोव्हेंबर" / "17 Nov" */
export function formatShortDate({ m, d }: IssueDate, lang: Lang): string {
  return lang === 'mr' ? `${toDevanagari(d)} ${MONTHS_MR[m - 1]}` : `${d} ${MONTHS_EN_SHORT[m - 1]}`
}

/** Publishers date their issues in Indian Standard Time, wherever the reader is. */
export const ISSUE_TIME_ZONE = 'Asia/Kolkata'

const istFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: ISSUE_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** The calendar date in India at instant `d`, whatever the device's time zone. */
export function istDate(d: Date): IssueDate {
  const parts = Object.fromEntries(istFormat.formatToParts(d).map((p) => [p.type, p.value]))
  return { y: Number(parts.year), m: Number(parts.month), d: Number(parts.day) }
}

/** IST calendar day key, e.g. 2026-11-17. The picker's max, and resets "read today" at IST midnight. */
export function dayKey(d: Date): string {
  const { y, m, d: day } = istDate(d)
  return `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** Case- and script-insensitive match against both names. */
export function matchesQuery(names: string[], query: string): boolean {
  const q = query.trim().toLowerCase().replace(/\s+/g, '')
  if (!q) return true
  return names.some((n) => n.toLowerCase().replace(/\s+/g, '').includes(q))
}
