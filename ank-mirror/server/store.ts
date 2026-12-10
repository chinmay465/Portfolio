import type { Db } from './db.ts'

export interface EditionRow {
  paper: string
  city: string
  date: string
  pages: number
  status: 'ok' | 'empty' | 'refused' | 'error'
  note: string | null
  fetched_at: string
}

/** Saved editions and their page images. Pages are kept in Postgres so a Render cron job and the web service can share them. */
export class MirrorStore {
  private db: Db
  constructor(db: Db) {
    this.db = db
  }

  async migrate() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS editions (
      paper text NOT NULL,
      city text NOT NULL,
      date date NOT NULL,
      pages int NOT NULL DEFAULT 0,
      status text NOT NULL,
      note text,
      fetched_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (paper, city, date)
    )`)
    await this.db.query(`CREATE TABLE IF NOT EXISTS pages (
      paper text NOT NULL,
      city text NOT NULL,
      date date NOT NULL,
      n int NOT NULL,
      mime text NOT NULL,
      bytes bytea NOT NULL,
      PRIMARY KEY (paper, city, date, n)
    )`)
  }

  async saveEdition(e: Omit<EditionRow, 'fetched_at'>, pages: { n: number; mime: string; bytes: Buffer }[]) {
    await this.db.query('DELETE FROM pages WHERE paper = $1 AND city = $2 AND date = $3', [e.paper, e.city, e.date])
    for (const p of pages) {
      await this.db.query('INSERT INTO pages (paper, city, date, n, mime, bytes) VALUES ($1, $2, $3, $4, $5, $6)', [
        e.paper, e.city, e.date, p.n, p.mime, p.bytes,
      ])
    }
    await this.db.query(
      `INSERT INTO editions (paper, city, date, pages, status, note, fetched_at) VALUES ($1, $2, $3, $4, $5, $6, now())
       ON CONFLICT (paper, city, date) DO UPDATE SET pages = EXCLUDED.pages, status = EXCLUDED.status, note = EXCLUDED.note, fetched_at = now()`,
      [e.paper, e.city, e.date, e.pages, e.status, e.note],
    )
  }

  async edition(paper: string, city: string, date: string): Promise<EditionRow | null> {
    const { rows } = await this.db.query<EditionRow>(
      `SELECT paper, city, to_char(date, 'YYYY-MM-DD') AS date, pages, status, note, fetched_at::text AS fetched_at
       FROM editions WHERE paper = $1 AND city = $2 AND date = $3`,
      [paper, city, date],
    )
    return rows[0] ?? null
  }

  async list(): Promise<EditionRow[]> {
    const { rows } = await this.db.query<EditionRow>(
      `SELECT paper, city, to_char(date, 'YYYY-MM-DD') AS date, pages, status, note, fetched_at::text AS fetched_at
       FROM editions ORDER BY date DESC, paper, city`,
    )
    return rows
  }

  async page(paper: string, city: string, date: string, n: number): Promise<{ mime: string; bytes: Buffer } | null> {
    const { rows } = await this.db.query<{ mime: string; bytes: Buffer | Uint8Array }>(
      'SELECT mime, bytes FROM pages WHERE paper = $1 AND city = $2 AND date = $3 AND n = $4',
      [paper, city, date, n],
    )
    const row = rows[0]
    return row ? { mime: row.mime, bytes: Buffer.from(row.bytes) } : null
  }

  /** Drops editions older than `keepDays` days before `today`. */
  async prune(today: string, keepDays: number) {
    await this.db.query(`DELETE FROM pages WHERE date < ($1::date - $2::int)`, [today, keepDays])
    await this.db.query(`DELETE FROM editions WHERE date < ($1::date - $2::int)`, [today, keepDays])
  }
}
