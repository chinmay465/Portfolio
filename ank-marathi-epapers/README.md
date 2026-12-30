# अंक · Ank

A bilingual (Marathi / English) hub for today's Marathi epapers. Pick a paper and it opens on the publisher's official site.

**Live:** [ank-marathi-epapers.onrender.com](https://ank-marathi-epapers.onrender.com) · part of the [Portfolio](../README.md) repo

**Papers:** Sakal, Lokmat, Maharashtra Times, Loksatta, Pudhari, Punya Nagari, Tarun Bharat

## Features

- Today's date in Marathi, with Devanagari numerals and Marathi month and weekday names. It's the date in India (labelled IST), so it matches the issue the links open wherever you are
- **Read today:** a paper is marked as read when you open it, and the marks reset at midnight IST. A progress row in the header tracks what you've read
- **Favourites:** pinned to the top and saved across visits
- **City and date links:** pick a city and an issue date, and each paper opens straight to that city's edition for that date. Sakal, Lokmat and Pudhari support this. Tarun Bharat, Loksatta and Maharashtra Times open the city's latest issue (their links can't pick a date). The others open their epaper home, because their sites didn't expose edition links. Publishers date their issues in IST, so "today" (the default date and the picker's latest date) is today in India, not on your device: in New York on the evening of 9 December you get the 10 December issue, and in Sydney early on 10 December you still get the 9th
- **City filter:** Pune by default. Papers with no edition in your city are greyed out, with a "Not available for Pune" tooltip, and open their main epaper if clicked
- Search in either script (`लोक` or `lok` both work); press `/` to focus search
- Light and dark themes, a Marathi/English UI toggle, and an installable PWA manifest
- **Works offline:** a service worker caches the app shell, so Ank still opens without a connection. It shows an offline screen explaining that epapers need a connection, and keeps your reading list (favourites and today's read marks) visible. Papers can be opened again once you're back online
- Responsive layout, visible keyboard focus and reduced-motion support

## Stack

React 19, TypeScript, Vite and Vitest. Fonts are self-hosted with Fontsource: Tiro Devanagari Marathi for the mastheads and Anek Devanagari for the UI. There's no UI library; the styles are hand-written CSS built on design tokens.

```
src/
  data/papers.ts        paper + city catalogue (add a paper here)
  data/papers.test.ts   every paper's deep links, pinned to the publisher URLs
  i18n.ts               typed Marathi/English strings
  lib/format.ts         Devanagari numerals, Marathi dates, IST day, search matching (+ tests)
  lib/storage.ts        localStorage-backed state, synced across windows, with validators and in-memory fallback (+ tests)
  lib/online.ts         online/offline status hook
  lib/precache.ts       service worker precache list (+ tests)
  sw.js                 service worker template; the build writes dist/sw.js
  components/PaperCard.tsx
  App.tsx
  App.storage.test.tsx  App renders with defaults when stored values are bad
  App.ist.test.tsx      header, picker, links and read marks follow IST in US and Australian time zones
```

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run lint
npm run build    # static output in dist/
```

## Deploy

**Render (free static site, redeploys on every push to `main`)**
1. Go to [dashboard.render.com](https://dashboard.render.com) → **New → Blueprint** and pick the Portfolio repo.
2. Render reads `render.yaml` at the repo root, builds this folder and serves `dist/`. After that, `git push` is the deploy.

Static sites on Render don't sleep, so there's no cold start.

On every push and PR, CI (`.github/workflows/ci.yml`) runs the tests, builds the app and smoke-tests the built page and its service worker.

The service worker is only registered in production builds. To try offline mode, run `npm run build && npm run preview`, load the page once, then switch the browser to offline in its dev tools and reload.

The worker's cache name is a hash of the precache list and of the contents of `icon.svg` and `manifest.webmanifest` (their URLs never change), so a deploy that changes any of them gives installed users a new worker and a fresh cache.

## Saved settings

Language, theme, city, favourites and read marks are kept in `localStorage` under `ank:*` keys. Each key has a validator in `App.tsx`; a value that is not valid JSON or has the wrong shape (an unknown city, a language other than `mr`/`en`, favourites that aren't a list of ids) is ignored and the default is used, so a stale or hand-edited entry can't stop the app from loading.

Open windows (say the installed app and a browser tab) stay in step: each one picks up the others' changes through the `storage` event, and a change is applied to what is stored at that moment, so favourites and read marks made in different windows are all kept. Language, theme and city follow along too.

## Adding a paper

Add an entry to `PAPERS` in `src/data/papers.ts` with the official epaper URL, founding year, headquarters, edition cities and a hue for the masthead tint. To link straight to editions, add `editions` (the publisher's code for each city) and `editionUrl` (how their URL is built).

Then add the paper to `EXPECTED` in `src/data/papers.test.ts`, with the exact URL each city should open, copied from the publisher's site. The tests fail until every paper and every edition has its URLs pinned there, and they fail again if a builder, a city code or the date format changes, so a broken link is caught in CI before it ships. If a publisher changes its URL format, update the builder and the pinned URLs together.

## Note

Ank only links to each publisher's official epaper. Some papers need a free sign-up or a subscription to read the full issue.
