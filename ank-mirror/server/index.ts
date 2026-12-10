import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createApp } from './app.ts'
import { readCities, readKeepDays } from './config.ts'
import { describeError, openDb } from './db.ts'
import { runOnce, todayInIndia } from './fetcher.ts'
import { MirrorStore } from './store.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const databaseUrl = process.env.DATABASE_URL?.trim() || undefined
const password = process.env.ANK_PASSWORD ?? ''
const secret = process.env.SESSION_SECRET ?? ''
const cities = readCities(process.env.MIRROR_CITIES)
const keepDays = readKeepDays(process.env.KEEP_DAYS)
// Off unless asked for: lets a visit fetch today's editions when the cron job hasn't yet.
const fetchOnVisit = process.env.FETCH_ON_VISIT === '1'

if (!password || !secret) console.warn('ANK_PASSWORD or SESSION_SECRET is not set: nobody can sign in.')

let store: MirrorStore | null = null
let running = false
let lastStart = 0

function refresh(): boolean {
  if (!store || running || Date.now() - lastStart < 30 * 60 * 1000) return false
  running = true
  lastStart = Date.now()
  runOnce(store, { date: todayInIndia(), cities, keepDays })
    .catch((err) => console.error('fetch failed:', describeError(err)))
    .finally(() => { running = false })
  return true
}

const app = createApp({
  store: () => store,
  password,
  secret,
  cities,
  distDir: path.join(__dirname, '..', 'dist'),
  refresh: fetchOnVisit ? refresh : undefined,
  secureCookie: Boolean(process.env.RENDER),
})
const PORT = Number(process.env.PORT) || 3000
app.listen(PORT, '0.0.0.0', () => console.log(`ank-mirror on http://localhost:${PORT}`))

async function connect(attempt = 1): Promise<void> {
  if (process.env.RENDER && !databaseUrl) {
    console.error('DATABASE_URL is not set. Add the Neon connection string in Render → Environment.')
    return
  }
  try {
    const db = await openDb(databaseUrl, path.join(__dirname, '..', 'data'))
    const s = new MirrorStore(db)
    await s.migrate()
    store = s
    console.log(`database ready (${db.kind})`)
  } catch (err) {
    const wait = Math.min(60, 5 * attempt)
    console.error(`database not ready: ${describeError(err)}. Retrying in ${wait}s.`)
    setTimeout(() => void connect(attempt + 1), wait * 1000)
  }
}
void connect()
