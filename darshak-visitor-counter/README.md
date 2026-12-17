# Darshak · visitor counter

Counts the people who visit the portfolio site (`portfolio-home`), with **one entry per visitor** however many pages they open, reload or come back to.

## How it counts

1. On its first visit, a browser gets a random id (`crypto.randomUUID()`), kept in `localStorage` as `darshak:id`.
2. Once per browser session, `portfolio-home` (`src/lib/visitor.ts`) sends `{ id, path, referrer }` to `POST /api/visit`. Route changes inside the site send nothing.
3. The server upserts on that id: a new id adds a row, a known id updates `last_seen`, and bumps `sessions` only if the last beacon was more than 30 minutes ago, so a second tab opened soon after doesn't make a visitor "returning". One row per visitor, always.

Skipped: dev and preview builds, automated browsers (`navigator.webdriver`), bot user agents (crawlers, link previews, headless Chrome) and browsers that opted out. Open the site once with `?notrack` to stop counting your own visits; `?track` undoes it.

Stored per visitor: the id, first and last seen, session count, landing page (path only, no query string), the referring site's host name and device type. No cookies, and IPs are never stored (they're held in memory for a minute for rate limiting).

Limits: one person on two devices or browsers counts twice, and clearing site data makes a returning visitor look new. Counting closer than that needs fingerprinting or sign-in.

## API

| Route | |
| --- | --- |
| `POST /api/visit` | Body (text/plain JSON): `{ "id": uuid, "path": "/projects", "referrer": "https://…" }`. Only origins in `ALLOWED_ORIGINS`; 30 per IP per minute (see Rate limit below). Answers `{ counted, new }`. |
| `GET /api/stats?days=30` | Open by default; needs `Authorization: Bearer <DASHBOARD_TOKEN>` only if `DASHBOARD_TOKEN` is set. Totals (all time, new today, seen today, new in the last 7 and 30 days, returning), new visitors per day, and the top landing pages, referrers and devices of visitors first seen in the range (`days`, 1–365). Every window is whole calendar days in IST, ending today. |
| `GET /api/health` | Health check. |

The service URL serves the dashboard. It's open: anyone with the link sees the counts, no login. Set `DASHBOARD_TOKEN` to lock it behind a token (asked once per browser).

## Rate limit

The client IP is the entry Render's proxy appends to `X-Forwarded-For`; the server trusts one proxy hop, so extra entries a client sends to the left of it are ignored. If the service ever sits behind more or fewer proxies, change the hop count (`trustProxy` in `createApp`, default 1). Up to 10,000 IPs are tracked at once (`maxTrackedIps`); beyond that, new IPs share one bucket with the same limit, which keeps memory bounded.

## Configuration

| Variable | |
| --- | --- |
| `DATABASE_URL` | Postgres connection string. Neon's free tier works (`postgres://…?sslmode=require`). Required on Render: without it `/api/health` reports the missing setting and no visits are saved. Locally it falls back to PGlite, an embedded Postgres (about 900 MB of memory, too much for a free Render instance). |
| `DASHBOARD_TOKEN` | Optional (the old `STATS_TOKEN` is ignored). When set, the dashboard and `/api/stats` need this token. Not set in `render.yaml`, so the dashboard is open. |
| `ALLOWED_ORIGINS` | Comma-separated sites that may send visits, e.g. `https://chinmay-upare.onrender.com`. Add the custom domain when it's live. |
| `DARSHAK_DATA_DIR` | PGlite folder when `DATABASE_URL` isn't set (default `./data`; `memory://` for in-memory). |

`portfolio-home` sends to `https://darshak-visitor-counter.onrender.com` by default; set `VITE_VISITOR_API` at build time if the service gets another URL.

## Run locally

```bash
npm install
npm run dev     # API on :3000, dashboard on :5173
npm test
```
