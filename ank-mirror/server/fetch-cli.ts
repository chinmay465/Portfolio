/**
 * The daily run, for the Render cron job: `npm run fetch` (optionally `-- 2026-12-10`).
 * Saves today's editions of the mirrored papers for MIRROR_CITIES into DATABASE_URL.
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readCities, readKeepDays } from './config.ts'
import { describeError, openDb } from './db.ts'
import { runOnce, todayInIndia } from './fetcher.ts'
import { MirrorStore } from './store.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const date = process.argv[2] ?? todayInIndia()
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
  console.error('Usage: npm run fetch [-- YYYY-MM-DD]')
  process.exit(2)
}

try {
  const db = await openDb(process.env.DATABASE_URL?.trim() || undefined, path.join(__dirname, '..', 'data'))
  const store = new MirrorStore(db)
  await store.migrate()
  const result = await runOnce(store, {
    date,
    cities: readCities(process.env.MIRROR_CITIES),
    keepDays: readKeepDays(process.env.KEEP_DAYS),
  })
  console.log(JSON.stringify(result))
  await db.close()
} catch (err) {
  console.error('fetch run failed:', describeError(err))
  process.exit(1)
}
