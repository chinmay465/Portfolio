import express from 'express'
import type { NextFunction, Request, Response } from 'express'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { COOKIE, issueToken, LoginLimiter, passwordMatches, readCookie, verifyToken } from './auth.ts'
import { CITY_NAMES, isCityId, PAPERS } from './catalogue.ts'
import type { CityId } from './catalogue.ts'
import { todayInIndia } from './fetcher.ts'
import type { MirrorStore } from './store.ts'

export interface AppOptions {
  /** Null while the database is connecting. */
  store: () => MirrorStore | null
  password: string
  secret: string
  cities: CityId[]
  distDir?: string
  /** Starts a fetch of today's editions in the background. Returns false if one is already running. */
  refresh?: () => boolean
  /** True when the cookie should be marked Secure (behind HTTPS). */
  secureCookie?: boolean
  loginLimit?: number
}

const DATE = /^\d{4}-\d{2}-\d{2}$/

export function createApp(opts: AppOptions) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 1)
  const limiter = new LoginLimiter(opts.loginLimit ?? 8)

  // Private by default: no indexing, no caching by shared caches, no referrer to other sites.
  app.use((_req, res, next) => {
    res.set({
      'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet, noimageindex',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Cache-Control': 'private, no-store',
    })
    next()
  })

  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').send('User-agent: *\nDisallow: /\n')
  })

  // Render's health check. Says nothing about the papers.
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, ready: Boolean(opts.store()), locked: Boolean(opts.password) })
  })

  app.get('/login', (req, res) => {
    res.type('html').send(loginPage(req.query.error === '1', req.query.wait === '1', !opts.password))
  })

  app.post('/login', express.urlencoded({ extended: false, limit: '2kb' }), (req, res) => {
    const ip = req.ip ?? 'unknown'
    if (limiter.blocked(ip)) return res.redirect(303, '/login?wait=1')
    const typed = typeof req.body?.password === 'string' ? req.body.password : ''
    if (!opts.password || !opts.secret || !passwordMatches(typed, opts.password)) {
      limiter.fail(ip)
      return res.redirect(303, '/login?error=1')
    }
    res.cookie(COOKIE, issueToken(opts.secret), {
      httpOnly: true,
      sameSite: 'strict',
      secure: opts.secureCookie ?? false,
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    })
    res.redirect(303, '/')
  })

  app.post('/logout', (_req, res) => {
    res.clearCookie(COOKIE, { path: '/' })
    res.redirect(303, '/login')
  })

  // Everything below needs the password.
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (verifyToken(readCookie(req.headers.cookie, COOKIE), opts.secret)) return next()
    if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'sign in first' })
    res.redirect(303, '/login')
  })

  app.get('/api/library', async (_req, res) => {
    const store = opts.store()
    res.json({
      today: todayInIndia(),
      cities: opts.cities.map((id) => ({ id, ...CITY_NAMES[id] })),
      papers: PAPERS,
      editions: store ? await store.list() : [],
      ready: Boolean(store),
    })
  })

  app.post('/api/refresh', (_req, res) => {
    const started = opts.refresh?.() ?? false
    res.status(started ? 202 : 200).json({ started })
  })

  app.get('/api/pages/:paper/:city/:date/:n', async (req, res) => {
    const { paper, city, date } = req.params
    const n = Number(req.params.n)
    const store = opts.store()
    if (!store) return res.status(503).json({ error: 'starting up' })
    if (!PAPERS.some((p) => p.id === paper && p.mode === 'mirror') || !isCityId(city) || !DATE.test(date) || !Number.isInteger(n) || n < 1) {
      return res.status(404).json({ error: 'not found' })
    }
    const page = await store.page(paper, city, date, n)
    if (!page) return res.status(404).json({ error: 'not found' })
    res.set('Cache-Control', 'private, max-age=86400')
    res.type(page.mime).send(page.bytes)
  })

  if (opts.distDir && existsSync(opts.distDir)) {
    const dist = opts.distDir
    app.use(express.static(dist, { index: false, setHeaders: (res) => res.set('Cache-Control', 'private, max-age=3600') }))
    app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')))
  }

  return app
}

function loginPage(error: boolean, wait: boolean, unset: boolean) {
  const note = unset
    ? 'ANK_PASSWORD isn’t set on the server yet, so nobody can sign in.'
    : wait
      ? 'Too many tries. Wait 15 minutes and try again.'
      : error
        ? 'That password didn’t match.'
        : ''
  return `<!doctype html>
<html lang="mr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive"><title>Ank · sign in</title>
<style>
:root{--paper:#eef1ec;--surface:#f9faf7;--ink:#16213d;--muted:#586179;--line:#cfd5cc;--accent:#0e6b5a;color-scheme:light}
@media (prefers-color-scheme:dark){:root{--paper:#0e1525;--surface:#151e33;--ink:#e8ebf2;--muted:#9ba4b8;--line:#29344d;--accent:#46b99f;color-scheme:dark}}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--paper);color:var(--ink);font:16px/1.5 system-ui,sans-serif}
form{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:2rem;width:min(22rem,90vw);display:grid;gap:.9rem}
h1{margin:0;font:400 2rem 'Noto Serif Devanagari',serif}p{margin:0;color:var(--muted)}
input,button{font:inherit;padding:.7rem .9rem;border-radius:10px;border:1px solid var(--line);background:var(--paper);color:var(--ink)}
button{background:var(--ink);color:var(--paper);border:0;cursor:pointer}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px}.err{color:#b3261e}
</style></head><body>
<form method="post" action="/login">
<h1>अंक</h1><p>Private reader. Sign in to read today’s saved editions.</p>
<label for="pw">Password</label>
<input id="pw" name="password" type="password" autocomplete="current-password" required autofocus>
<button type="submit">Sign in</button>
${note ? `<p class="err" role="alert">${note}</p>` : ''}
</form></body></html>`
}
