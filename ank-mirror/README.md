# अंक · Ank Mirror (private)

A private, password-protected reader for the free Marathi epapers, for one person's own reading. Nothing is fetched ahead of time and nothing is stored: when you open an edition, the server gets that edition's free pages from the publisher, holds it in memory while you read, and drops it after 30 minutes without a page view. There's no database and no scheduled job.

It is not a public site: every route except the sign-in page and `/api/health` needs the password, `robots.txt` disallows everything, and every response carries `X-Robots-Tag: noindex`.

The public [Ank hub](../ank-marathi-epapers) still links to every paper on the publisher's own site.

## Which papers are fetched

Checked in December 2026. A paper is fetched only when its epaper is readable without signing in or paying, its robots.txt and terms allow it, and it answers ordinary requests.

| Paper | Here | Why |
| --- | --- | --- |
| Sakal | First 3 pages, fetched when opened | Sakal shows the first 3 pages of every edition free; from page 4 its reader asks for a Sakal+ subscription, so those pages aren't fetched by any route. No robots.txt rules. |
| Lokmat | Link | The site turns away automated requests. |
| Maharashtra Times | Link | Opens the Mumbai edition on the Times epaper site (`epaper.indiatimes.com`); not fetched. |
| Loksatta | Link | The site turns away automated requests. |
| Punya Nagari | Link | Its terms don't allow automated access or copies without permission. |
| Tarun Bharat | Link | Full editions are sold per issue or by subscription. |
| Pudhari | Link | Reading needs a sign-in. |

## What happens when you open an edition

- You pick a city, an edition (Main, the city and district editions, or Saptarang on Sundays) and a date (today or the 6 days before it) and press Read on Sakal.
- The server opens Sakal's reader view for pages 1 to 3 of that edition (`home.aspx?q=Pune/Saptarang/2026-12-06/2`), 3 seconds apart, and downloads the page image each one shows from Sakal's own image host. It stops early when the reader shows a page it already had or one from another date or edition (that edition wasn't published that day), and it never asks for page 4 or later.
- The reader opens as soon as page 1 is downloaded; the other pages keep downloading in the background, and the browser pulls each one in as it arrives. Turning to a page that's still on its way shows it the moment it lands, without waiting for the rest. The last page links to the rest of the edition on Sakal's own site.
- The list and the reader each have their own address (`/read/sakal/pune/Main/2026-12-10` for an edition), so the phone's back button returns from the reader to the list, and reloading the reader reopens the same edition.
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
