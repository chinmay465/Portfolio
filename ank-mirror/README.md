# अंक · Ank Mirror (private)

A private, password-protected copy of the free Marathi epapers, for one person's own reading. Once a day it saves each listed city's edition, page by page, and shows it in a simple reader. It is not a public site: every route except the sign-in page and `/api/health` needs the password, `robots.txt` disallows everything, and every response carries `X-Robots-Tag: noindex`.

The public [Ank hub](../ank-marathi-epapers) still links to every paper on the publisher's own site.

## Which papers are saved

Checked in December 2026. A paper is saved only when its epaper is readable without signing in or paying, its robots.txt and terms allow it, and it answers ordinary requests.

| Paper | Here | Why |
| --- | --- | --- |
| Sakal | Saved | Free to read, no robots.txt rules, and the reader page itself offers a download. Pages come from Sakal's own reader, one page at a time. |
| Lokmat | Link | The site turns away automated requests. |
| Maharashtra Times | Link | The Times epaper site turns away automated requests. |
| Loksatta | Link | The site turns away automated requests. |
| Punya Nagari | Link | Its terms don't allow automated access or copies without permission. |
| Tarun Bharat | Link | Full editions are sold per issue or by subscription. |
| Pudhari | Link | Reading needs a sign-in. |

## How the fetch behaves

- One run a day (the Render cron job at 7:00 IST), plus an optional "Fetch today now" button when `FETCH_ON_VISIT=1`, limited to once every 30 minutes.
- It names itself honestly (`AnkPersonalReader/1.0`), reads each site's robots.txt first, waits 3 seconds between requests to a host, and never retries.
- A 401, 403 or 429, a robots.txt rule, or a bot-check page stops that site for the rest of the run, and the reader shows the paper as not saved. It never goes around a block.
- Sakal: for each city it opens the reader page for page 1, 2, 3… (`home.aspx?q=Pune/Main/2026-12-10/2`), takes the page image that page shows from Sakal's own S3 host, and stops at the last page. About 17 requests per city per day.
- Editions older than `KEEP_DAYS` (7) are deleted after each run. Two cities for a week is roughly 100 to 200 MB in Postgres.

## Settings

| Variable | What it does |
| --- | --- |
| `ANK_PASSWORD` | The sign-in password. Nobody can sign in until it's set. |
| `SESSION_SECRET` | Signs the session cookie. Render generates it. Changing it signs everyone out. |
| `DATABASE_URL` | Postgres for the saved pages (Neon's free tier works). Without it, an embedded database in `data/` is used, for local runs only. |
| `MIRROR_CITIES` | Ank city ids to save, comma-separated, up to 6. Default `pune,mumbai`. |
| `KEEP_DAYS` | Days of editions to keep. Default 7. |
| `FETCH_ON_VISIT` | `1` turns on the "Fetch today now" button on the web service. |

## Run locally

```bash
npm install
ANK_PASSWORD=pick-one SESSION_SECRET=anything npm run dev   # http://localhost:5173
npm run fetch                                               # today's run, into ./data
npm run fetch -- 2026-12-10                                 # a given date
npm test
```

## Deploy

`render.yaml` at the repo root defines two services: `ank-mirror` (free web service) and `ank-mirror-daily` (cron job, Starter plan, $1/month minimum on Render). When Render asks, paste the Neon connection string into `DATABASE_URL` and choose `ANK_PASSWORD`.
