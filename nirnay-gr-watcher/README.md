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
2. It reads the newest listing pages (10 GRs a page) until it reaches GRs it already has, downloads each new PDF and takes its text with pdf.js. Most GR PDFs are typed in the Sakal Marathi font, whose text layer maps letters to the wrong characters; when the text looks garbled, the job renders the first four pages and reads them with Tesseract's Marathi OCR instead (`scripts/ingest/ocr.ts`). It then summarises the text with fixed rules (`src/core/summary.ts`): GRs follow one layout (वाचा, प्रस्तावना, शासन निर्णय, signature), so the summary is the first points after the "शासन निर्णय" or "शासन परिपत्रक" heading, plus the percentages, amounts and dates in it. No AI service or API key is involved.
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

The feed job locally: `DATA_DIR=feed npm run ingest` (optional `MAX_PAGES`, `MAX_NEW`, `DELAY_MS`). For OCR install `poppler-utils`, `tesseract-ocr` and `tesseract-ocr-mar` (Debian/Ubuntu) or `poppler` and `tesseract-lang` (Homebrew).

## Limits

- **Checked against the live portal on 13 Dec 2026**: the listing parser read 4 pages (40 GRs) through the portal's ASP.NET pager, and all 10 GRs tried had a garbled text layer and read cleanly by OCR. The portal can change its page at any time; if page 1 has no GR rows the run fails with a clear error, and it warns when it may have missed GRs.
- **OCR makes small mistakes**, mostly in English words inside a Marathi page (for example "PA-22" read as "79-22") and in tables. Summaries drop the obvious symbol noise, but check the PDF before acting.
- **OCR needs `poppler-utils`, `tesseract-ocr` and `tesseract-ocr-mar`.** The workflow installs them. Without them, a garbled GR keeps its title, tags and PDF link but gets no summary, and the run says so. Reading by OCR takes about 8 seconds a GR.
- **Summaries are rules, not understanding.** They quote the order's first points; they don't explain them. Check the PDF before acting.
- **Notifications are Android-only and unscheduled.** The OS decides when the background check runs (at least an hour apart, often longer). On the web, matches show when you open the page.
- **Search covers what the app has loaded**: 14 days by default, up to 120.
