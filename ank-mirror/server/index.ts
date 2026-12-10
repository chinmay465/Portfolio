import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createApp } from './app.ts'
import { Editions } from './editions.ts'
import { fetchSakal, sakalClient } from './sources/sakal.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const password = process.env.ANK_PASSWORD ?? ''
const secret = process.env.SESSION_SECRET ?? ''

if (!password || !secret) console.warn('ANK_PASSWORD or SESSION_SECRET is not set: nobody can sign in.')

// Nothing is fetched until you open an edition, and nothing is written to disk.
// Page 1 is served as soon as it's in; the rest download in the background.
// Each open gets a fresh client, so one refusal doesn't block later reads.
const editions = new Editions({
  load: (paper, city, edition, date, onPage) => (paper === 'sakal' ? fetchSakal(sakalClient(), city, edition, date, onPage) : Promise.resolve([])),
})

const app = createApp({
  editions,
  password,
  secret,
  distDir: path.join(__dirname, '..', 'dist'),
  secureCookie: Boolean(process.env.RENDER),
})
const PORT = Number(process.env.PORT) || 3000
app.listen(PORT, '0.0.0.0', () => console.log(`ank-mirror on http://localhost:${PORT}`))
