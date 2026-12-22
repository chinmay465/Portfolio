import type { Db } from './db.ts'

/** Days are counted in IST, so "today" matches the owner's calendar. */
export const TZ = 'Asia/Kolkata'

export type Device = 'mobile' | 'tablet' | 'desktop'

export interface Visit {
  id: string
  path: string
  referrer: string | null
  device: Device
}

export interface Ranked {
  label: string
  visitors: number
}

export interface Stats {
  storage: Db['kind']
  total: number
  today: number
  last7: number
  last30: number
  activeToday: number
  returning: number
  days: number
  daily: { date: string; visitors: number }[]
  pages: Ranked[]
  referrers: Ranked[]
  devices: Ranked[]
}

/** SQL for midnight IST, `daysBack` days before the IST date `today` (both SQL expressions). */
function istDayStart(today: string, daysBack: string): string {
  return `((${today} - ${daysBack})::timestamp AT TIME ZONE '${TZ}')`
}

/** A repeat visit counts as a new session only after this long without a beacon (a second tab isn't one). */
export const SESSION_GAP_MINUTES = 30

/**
 * One row per visitor. The browser sends its random id once per tab session; a repeat id
 * only updates `last_seen`, and bumps `sessions` when the visitor was away for more than
 * SESSION_GAP_MINUTES, so moving between pages, reloading, opening a second tab or coming
 * back next week never adds a second row.
 */
export class VisitorStore {
  private readonly db: Db

  constructor(db: Db) {
    this.db = db
  }

  async migrate(): Promise<void> {
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS visitors (
        id           uuid PRIMARY KEY,
        first_seen   timestamptz NOT NULL,
        last_seen    timestamptz NOT NULL,
        sessions     integer NOT NULL DEFAULT 1,
        landing_path text NOT NULL,
        referrer     text,
        device       text NOT NULL
      )`)
    await this.db.query('CREATE INDEX IF NOT EXISTS visitors_first_seen ON visitors (first_seen)')
  }

  /** Returns true when this is the visitor's first ever entry. */
  async record(visit: Visit, now = new Date()): Promise<boolean> {
    const { rows } = await this.db.query<{ inserted: boolean }>(
      `INSERT INTO visitors (id, first_seen, last_seen, landing_path, referrer, device)
       VALUES ($1, $2, $2, $3, $4, $5)
       ON CONFLICT (id) DO UPDATE
         SET last_seen = EXCLUDED.last_seen,
             sessions = visitors.sessions
               + CASE WHEN EXCLUDED.last_seen - visitors.last_seen > make_interval(mins => $6) THEN 1 ELSE 0 END
       RETURNING (xmax = 0) AS inserted`,
      [visit.id, now.toISOString(), visit.path, visit.referrer, visit.device, SESSION_GAP_MINUTES],
    )
    return rows[0]?.inserted === true
  }

  /**
   * Every window is whole IST calendar days ending today, the same days the
   * daily chart shows, so "new, 7 days" equals the sum of the last seven bars.
   */
  async stats(days: number, now = new Date()): Promise<Stats> {
    const at = now.toISOString()
    const today = `($1::timestamptz AT TIME ZONE '${TZ}')::date`

    const [totals, daily, pages, referrers, devices] = await Promise.all([
      this.db.query<Omit<Stats, 'storage' | 'days' | 'daily' | 'pages' | 'referrers' | 'devices'>>(
        `SELECT
           count(*)::int AS total,
           count(*) FILTER (WHERE (first_seen AT TIME ZONE '${TZ}')::date = ${today})::int AS today,
           count(*) FILTER (WHERE first_seen >= ${istDayStart(today, '6')})::int AS last7,
           count(*) FILTER (WHERE first_seen >= ${istDayStart(today, '29')})::int AS last30,
           count(*) FILTER (WHERE (last_seen AT TIME ZONE '${TZ}')::date = ${today})::int AS "activeToday",
           count(*) FILTER (WHERE sessions > 1)::int AS returning
         FROM visitors`,
        [at],
      ),
      this.db.query<{ date: string; visitors: number }>(
        `SELECT to_char(d, 'YYYY-MM-DD') AS date, count(v.id)::int AS visitors
         FROM generate_series(${today} - ($2::int - 1), ${today}, interval '1 day') AS d
         LEFT JOIN visitors v ON (v.first_seen AT TIME ZONE '${TZ}')::date = d::date
         GROUP BY d ORDER BY d`,
        [at, days],
      ),
      this.ranked('landing_path', today, at, days),
      this.ranked(`coalesce(referrer, 'Direct')`, today, at, days),
      this.ranked('device', today, at, days),
    ])

    return {
      storage: this.db.kind,
      ...totals.rows[0],
      days,
      daily: daily.rows,
      pages,
      referrers,
      devices,
    }
  }

  /** Top values of one column among visitors first seen in the window. */
  private async ranked(column: string, today: string, at: string, days: number): Promise<Ranked[]> {
    const { rows } = await this.db.query<Ranked>(
      `SELECT ${column} AS label, count(*)::int AS visitors
       FROM visitors
       WHERE first_seen >= ${istDayStart(today, '($2::int - 1)')}
       GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 8`,
      [at, days],
    )
    return rows
  }
}
