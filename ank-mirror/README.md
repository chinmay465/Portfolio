# अंक · Ank Mirror (private)

A private, password-protected reader for the free Marathi epapers, for one person's own reading. Nothing is fetched ahead of time and nothing is stored: when you open an edition, the server gets that whole edition from the publisher, holds it in memory while you read, and drops it after 30 minutes without a page view. There's no database and no scheduled job.

It is not a public site: every route except the sign-in page and `/api/health` needs the password, `robots.txt` disallows everything, and every response carries `X-Robots-Tag: noindex`.

The public [Ank hub](../ank-marathi-epapers) still links to every paper on the publisher's own site.

## Which papers are fetched

Checked in December 2026. A paper is fetched only when its epaper is readable without signing in or paying, its robots.txt and terms allow it, and it answers ordinary requests.

| Paper | Here | Why |
| --- | --- | --- |
| Sakal | Fetched when opened | Free to read, no robots.txt rules, and the reader page itself offers a download. |
| Lokmat | Link | The site turns away automated requests. |
| Maharashtra Times | Link | The Times epaper site turns away automated requests. |
| Loksatta | Link | The site turns away automated requests. |
| Punya Nagari | Link | Its terms don't allow automated access or copies without permission. |
| Tarun Bharat | Link | Full editions are sold per issue or by subscription. |
| Pudhari | Link | Reading needs a sign-in. |

## What happens when you open an edition

- You pick a city and a date (today or the 6 days before it) and press Read on Sakal.
- The server opens Sakal's reader for page 1 (`home.aspx?q=Pune/Main/2026-12-10`), reads the page count from the page picker and page 1's image, then downloads every page image of that edition from Sakal's own image host. Sakal names pages in runs (`…_GN_0101`, `…_GN_0102`, then `…_DA_001`, `…_DA_002` …), so each image is guessed from the one before, and when a guess misses the server opens that page's reader view to find the new run.
- The reader then opens, and the browser pulls every page up front, so turning pages never waits on Sakal.
- Only the edition you open is fetched. Opening the same edition again within 30 minutes uses the copy in memory. At most two editions are held at once.
- It names itself honestly (`AnkPersonalReader/1.0`), reads robots.txt first, never retries, and a 401, 403 or 429, a robots.txt rule or a bot-check page stops that fetch and shows the reason. It never goes around a block.

## Settings

| Variable | What it does |
| --- | --- |
| `ANK_PASSWORD` | The sign-in password. Nobody can sign in until it's set. |
| `SESSION_SECRET` | Signs the session cookie. Render generates it. Changing it signs everyone out. |

## Run locally

```bash
npm install
ANK_PASSWORD=pick-one SESSION_SECRET=anything npm run dev   # http://localhost:5173
npm test
```

## Deploy

`render.yaml` at the repo root defines one free web service, `ank-mirror`. When Render asks, choose `ANK_PASSWORD`. A free Render service sleeps after 15 minutes without visits, so the first open after a quiet spell takes about a minute longer.
