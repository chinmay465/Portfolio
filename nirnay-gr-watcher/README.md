# Nirnay (निर्णय)

Maharashtra government resolutions (GRs), every day, with keyword alerts, plain summaries and search inside the PDFs.

The state publishes dozens of GRs a day as Marathi PDFs on [gr.maharashtra.gov.in](https://gr.maharashtra.gov.in/1145/Government-Resolutions). State employees, teachers, pensioners, MPSC aspirants and journalists follow them for DA, pay, transfers, recruitment and scheme rules, but the portal is a plain list behind a captcha search. Nirnay reads the portal for you, says what each GR decides, and tells you when one matches what you follow.

Not an official government app.

## Screens

- **Feed (आजचे):** the last 14 days of GRs grouped by date, newest first. Filter by topic (DA, transfers, recruitment, pension, teachers and schools, funds released, holidays…) or by department. Each card shows the department, the title, the first line of the summary and topic tags.
- **GR page:** the summary (the first points of the order itself), key figures and dates (percentages, amounts, effective dates), the GR date, department, code and size, and buttons to open the official PDF, save it or share it.
- **Search (शोध):** every word must appear in the title, summary or PDF text. English words such as DA, transfer or pension also find the Marathi terms. Search the last 14, 30 or 120 days.
- **Alerts (सूचना):** your keywords (DA and बदली to start with) and departments to watch, the GRs that match them with new ones marked, and an unseen count on the tab. In the Android app, a switch turns on phone notifications: about once an hour the app checks the feed in the background and sends one notification for new matches.
- **Saved (जतन):** GRs you saved, kept whole on the device even after they drop out of the feed.

The interface is in Marathi or English (button at the top right). GR titles and text stay in Marathi.

## How it works

```
gr.maharashtra.gov.in ──(hourly GitHub Action)──▶ nirnay-data branch ──(raw.githubusercontent.com)──▶ app
```

1. `.github/workflows/nirnay-feed.yml` runs every hour from 08:50 to 20:50 IST, Monday to Saturday, and on demand (**Actions → Nirnay GR feed → Run workflow**).
2. It reads the newest listing pages (10 GRs a page) until it reaches GRs it already has, downloads each new PDF, takes its text with pdf.js and summarises it with fixed rules (`src/core/summary.ts`): GRs follow one layout (वाचा, प्रस्तावना, शासन निर्णय, signature), so the summary is the first points after the "शासन निर्णय" or "शासन परिपत्रक" heading, plus the percentages, amounts and dates in it. No AI service or API key is involved.
3. It writes `index.json` and one `days/<date>.json` per GR date (title, department, date, code, PDF link, summary, tags and up to 15,000 characters of PDF text) and force-pushes them to the `nirnay-data` branch as a single commit. It keeps 120 days.
4. The app reads that branch, caches what it loaded for offline use, and does search and alert matching on the device.

## Run it

```bash
npm ci
npm run web            # Expo web on localhost; Android: npm run android (needs a development build for notifications)
npm run lint && npm run typecheck && npm test
npm run build          # static web build in dist/
```

Against made-up sample data instead of the live feed:

```bash
npm run sample-feed -- dist-local/feed
EXPO_PUBLIC_FEED_BASE=http://localhost:4310/feed npx expo export --platform web --output-dir dist-local
python3 -m http.server 4310 -d dist-local
```

The feed job locally: `DATA_DIR=feed npm run ingest` (optional `MAX_PAGES`, `MAX_NEW`, `DELAY_MS`).

## Limits

- **The portal parser has not been run against the live site yet.** It was written from the portal's columns and PDF paths as seen on 13 Dec 2026, and tested on synthetic pages. The first run of the feed workflow will show whether it reads the real page; if the page has no GR rows it fails with a clear error.
- **Paging is a guess.** The portal's pager looks like an ASP.NET postback; the job sends it back with the page's form fields and session cookie. If the portal wants the captcha for paging too, only page 1 (10 GRs) is read per run; the hourly schedule usually keeps up, and the run warns when it may have missed some.
- **PDF text is often garbled.** Many GR PDFs come out of pdf.js with broken conjuncts and doubled vowel signs. Nirnay repairs the common cases and marks the rest; those summaries can read oddly, and search inside their text can miss words. Scanned PDFs without text get no summary (tags still come from the title).
- **Summaries are rules, not understanding.** They quote the order's first points; they don't explain them. Check the PDF before acting.
- **Notifications are Android-only and unscheduled.** The OS decides when the background check runs (at least an hour apart, often longer). On the web, matches show when you open the page.
- **Search covers what the app has loaded**: 14 days by default, up to 120.
