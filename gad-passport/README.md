# Gad Passport (गड पासपोर्ट)

A passport for Maharashtra's forts. Climb a fort, press **Check my location** at the top, and
the fort is stamped only if your phone's GPS puts you on it. Your passport shows how many forts
you've climbed, district by district, with ranks from a fort's garrison (नवा मावळा → मावळा →
शिलेदार → हवालदार → किल्लेदार → सरदार → सरनोबत). Share a card on WhatsApp or Instagram, and
send friends your passport link to compare on a leaderboard. Marathi and English.

Each fort has its own page with its history (from Wikipedia, readable offline) and 360°
views (free Commons panoramas in the app, plus a Google Street View link).

Expo (React Native) app for Android and the web. No accounts and no server: stamps and friends
stay on the phone.

## How a stamp is checked

`src/core/geo.ts`, `checkStamp`:

- The GPS reading must be 50 m accurate or better, less than 2 minutes old, and on Android not
  from a mock-location app (`mocked` flag).
- Forts with an OpenStreetMap outline (about a third): you must be inside the outline or within
  60 m of it.
- Forts known only as a point: within 250 m of the point (OSM) or 400 m (Wikidata only, marked
  approximate in the app). The point is moved to the highest spot found nearby where that is
  clearly above the mapped centre.

This keeps honest climbers from being refused on a big plateau, and stops a stamp from the road
at the base. It can't stop someone who roots their phone and fakes GPS without the mock flag;
the leaderboard is for friends who trust each other.

## No mobile network on the fort

Most forts have weak or no mobile signal, so the stamp path never touches the network: the fort
list and outlines are bundled in the app (`src/data/forts.json`), GPS works from satellites
alone, stamps are saved on the phone (AsyncStorage) and the share card is drawn on the phone.
Only the Google Maps and Wikipedia links need a connection.

The website works offline too, once it has been opened with network: `scripts/pwa.mjs` runs
after the web export and adds a web manifest, home-screen icons and a service worker
(`dist/sw.js`) that keeps every file of the build, fort data included. Installed to the home
screen (Chrome: Install; Safari: Share, Add to Home Screen) it opens like an app. Each deploy
gets a new cache, picked up the next time the app opens with network. The passport screen
shows an install card on the website.

On the website, stamps live in the browser's storage (AsyncStorage uses localStorage there);
the app asks the browser to keep it (`navigator.storage.persist`). Clearing the browser's data
still loses it, so About has a backup code (`src/core/backup.ts`, `GPB1.` + the passport as
base64url JSON) to copy or send to yourself and paste back; restoring merges and keeps the
earlier stamp for each fort.

Without network help (A-GPS) a phone's first fix can take one to three minutes, so a check
(`src/data/location.ts`, `src/core/gpsWait.ts`) keeps listening instead of failing fast: it
shows the accuracy as it improves and stops at 20 m or better, at 50 m or better after 15 s,
or after 3 minutes with the best fresh reading. The user can stop it.

## Fort pages: history and 360° views

Tap any fort in the passport to open its page.

- **History and info**: the fort's Wikipedia article in Marathi (or English when there is no
  Marathi one, and the other way round), a few thousand characters with its section headings,
  with **Read more** and a link to the full article. It ships inside the app
  (`src/data/fort-info.json`, a separate chunk on the web), so it reads with no network.
  Text: Wikipedia contributors, CC BY-SA 4.0; each page credits and links its article.
- **360° views**: free 360° photos from Wikimedia Commons, opened in a drag-to-look-around
  viewer ([Pannellum](https://pannellum.org/), MIT, bundled with the app), with the photographer
  and licence under each. Only photos Commons itself marks as 360° (2:1 equirectangular, in a
  360°/equirectangular category or with the Pano360 template) are used; nothing is copied from
  other websites' virtual tours. Every fort also has a **Google Street View** link that opens
  Google Maps at the fort in Street View mode, which shows Google's or visitors' 360° photos
  where there are any. 360° photos and Street View need internet.

  Coverage (December 2026): history for 214 of the 354 forts (156 in Marathi, 210 in English).
  Free 360° photos on Commons for only 2 forts, Nagardhan and Korlai; every other fort has the
  Street View link only. Upload more 360° photos to Commons (with the Pano360 template) and the
  next `panos` run picks them up.

Data: `scripts/forts/fetch-info.mjs` (Wikipedia text and Commons photos by location) and
`scripts/forts/fetch-panos.mjs` (Commons photos by fort name and category) run in GitHub
Actions (`gad-forts.yml`, jobs `info` and `panos`); `npm run forts:info` builds
`src/data/fort-info.json` from their output.

## Friends without a server

A passport code (`src/core/friendCode.ts`) carries your name, the date and the ids of the forts
you've stamped, with a 4-character check against typos:

    https://gad-passport.onrender.com/?f=GP1.<name>.<day>.<ids>.<check>

Opening the link (or pasting it in **Add a friend**) adds that friend to your leaderboard. A
newer link from the same friend replaces the old one. Codes aren't signed, so the app says so.

## Fort data

`src/data/forts.json` is bundled with the app. It is built in two steps:

1. `scripts/forts/fetch.mjs` (needs the network; run in GitHub Actions by `gad-forts.yml`)
   - Wikidata: items in a box around Maharashtra that are forts, hill forts, sea forts, citadels
     or castles, with English and Marathi labels and Wikipedia links.
   - OpenStreetMap (Overpass): `historic=fort|castle|fortification|citywalls|ruins` in
     Maharashtra, with outlines, and the district boundaries.
   - OpenTopoData (SRTM 30 m): heights at each fort's centre, at points across its outline (or
     around the point), and 1.5 km away, to find the top and tell hill, sea and land forts apart.
2. `scripts/forts/merge.ts` (offline, `npm run forts:build`): drops palaces, wadas, gates and
   temples, merges OSM and Wikidata records of the same fort, puts each fort in a district,
   keeps sea forts just off the coast and drops forts in neighbouring states.

To refresh: run the **Gad Passport fort data** workflow, download the `gad-forts-candidates`
artifact to `scripts/forts/candidates.json`, then `npm run forts:build`.

Credits: © OpenStreetMap contributors (ODbL 1.0), Wikidata (CC0), SRTM via OpenTopoData,
Wikipedia text (CC BY-SA 4.0), Wikimedia Commons photos (each photo's own licence).

### Known gaps

- Some forts are missing or have only an approximate point. Fixing them in OpenStreetMap fixes
  the next build.
- Pinnacles mapped as peaks rather than forts (Kalavantin, for one) aren't in the list.

## Run

```
npm ci
npm run web        # or: npm run android
npm test           # stamp rules, friend codes, passport, backup, data merge, fort info
npm run forts:info # rebuild src/data/fort-info.json from the raw history and 360° files
npm run typecheck && npm run lint
npm run build      # web build in dist/
npm run test:e2e   # after serving dist/ on :4320; faked GPS at Sinhagad
```

CI uploads an Android APK (`gad-passport-apk`, debug-signed) for trying stamps on a real phone.
