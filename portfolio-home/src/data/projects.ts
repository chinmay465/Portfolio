export type ProjectId = 'rail' | 'bachat' | 'kavach' | 'swar' | 'rakshak' | 'ekatra' | 'disha' | 'ank' | 'nirnay' | 'gad' | 'shodh' | 'setu'

export interface Project {
  id: ProjectId
  name: string
  /** Name in Devanagari, drawn by the hero particle field and the panel outline. */
  glyph: string
  /** What the Devanagari name means, in plain English. */
  meaning: string
  tagline: string
  points: string[]
  stack: string[]
  kind: 'Static site' | 'Node web service' | 'Python web service' | 'Android app'
  /** Deployed web app. Pinged by the status console. Absent for the Android apps and private apps. */
  live?: string
  /** Where to get the Android APK (built by CI). A web app can have one too (Bachat). */
  download?: string
  /** Source on GitHub. Absent for apps kept in a private repository. */
  code?: string
  /** An interactive demo on the project page, for apps without a public build. */
  demo?: boolean
  /** A short how-it-works on the project page, for private apps a browser can't run (SMS, telephony). */
  explainer?: { intro: string; steps: string[]; note: string }
  accent: string
}

const repo = 'https://github.com/chinmay465/Portfolio'

export const REPO_URL = repo
export const GITHUB_URL = 'https://github.com/chinmay465'

export const projects: Project[] = [
  {
    id: 'rail',
    name: 'Rail Planner',
    glyph: 'मार्ग',
    meaning: 'route',
    tagline: 'When Indian Railways bookings open, and the routes that still get you there when direct trains are full.',
    points: [
      'General and Tatkal booking windows for every leg, counted from the train\'s origin, with a calendar reminder',
      'Alternate routes within your limits on extra time, extra distance and changes, through via stations with planned stops',
      'A round-by-round search over the useful change points, sorted and filtered on the server, 50 results at a time',
      'Live seat availability per leg (AVL, RAC, WL), with rate-limit handling and a toggle to hide waitlisted routes',
    ],
    stack: ['Python', 'FastAPI', 'React', 'TypeScript', 'Docker'],
    kind: 'Python web service',
    live: 'https://chinmay-rail-planner.onrender.com',
    code: `${repo}/tree/main/rail-planner`,
    accent: '#ff6b3d',
  },
  {
    id: 'bachat',
    name: 'Bachat',
    glyph: 'बचत',
    meaning: 'savings',
    tagline: 'Alerts for big offers on Zomato, Swiggy, Instamart, Blinkit, Zepto, Amazon, Flipkart and PVR, by your own rules.',
    points: [
      'Watches public deal channels and works out the store and the real discount from each post: price against MRP, flat-off-on-minimum, buy-one-get-one and ₹1 deals',
      'Your rules: minimum discount, which stores, offers live now or posted earlier, keywords, muted words and quiet hours',
      'A separate loud alert for extraordinary deals: real 90%+ off or a price error, from any store, even during quiet hours',
      'A PWA with web push, scanned every ten minutes by GitHub Actions, and a Kotlin Android app that checks on the phone itself',
      'One discount engine in TypeScript with a Kotlin port, both held to the same shared test cases',
    ],
    stack: ['React 19', 'TypeScript', 'Express', 'Web Push', 'Kotlin', 'Jetpack Compose', 'WorkManager'],
    kind: 'Node web service',
    live: 'https://bachat-offer-alerts.onrender.com',
    download: `${repo}/actions/workflows/ci.yml?query=branch%3Amain`,
    code: `${repo}/tree/main/bachat-offer-alerts`,
    accent: '#d4ff3a',
  },
  {
    id: 'kavach',
    name: 'Kavach',
    glyph: 'कवच',
    meaning: 'armour',
    tagline: 'A system-wide Android ad blocker that runs as a local VPN.',
    points: [
      'Filters DNS for every app through a local VpnService, so ads and trackers are blocked without root or a remote server',
      'About 76,000 ad and tracker domains, plus your own blocks, allows and wildcard patterns',
      'Encrypted DNS-over-HTTPS upstream, no analytics SDKs, and a privacy check on every APK in CI',
      'Live lookups you can export, and Kavach On/Off shortcuts for automation like Samsung Routines',
    ],
    stack: ['Kotlin', 'Android VpnService', 'DNS-over-HTTPS', 'Coroutines', 'GitHub Actions'],
    kind: 'Android app',
    download: `${repo}/actions/workflows/ci.yml?query=branch%3Amain`,
    code: `${repo}/tree/main/kavach-adblock`,
    accent: '#4ade80',
  },
  {
    id: 'swar',
    name: 'Swar',
    glyph: 'स्वर',
    meaning: 'a musical note',
    tagline: 'A YouTube Music player of its own: native screens, its own playback engine, no ads.',
    points: [
      'Native Home, Search, Library, album, artist and playlist screens in Jetpack Compose, fed by YouTube Music\'s own web API',
      'Its own stream lookup and Media3 ExoPlayer: background and screen-off playback, lock screen, headset and Bluetooth controls',
      'Sign in once and your Home, liked songs and playlists come along; a Song | Video switch picks whichever version sounds better',
      'Library built around your listening: a live pulse with hours and a sound signature, Jump back in, On repeat and your playlists',
      'Add songs to playlists or take them out, make new ones, and download songs, albums and playlists to play offline',
      'Home learns from what you play and skip, unavailable songs never show up, and updates install over the old version',
    ],
    stack: ['Kotlin', 'Jetpack Compose', 'Media3 ExoPlayer', 'InnerTube API', 'OkHttp', 'GitHub Actions'],
    kind: 'Android app',
    demo: true,
    accent: '#5b8cff',
  },
  {
    id: 'rakshak',
    name: 'Rakshak',
    glyph: 'रक्षक',
    meaning: 'protector',
    tagline: 'Find, ring or lock a lost Android phone with a secret text, with no mobile data at all.',
    points: [
      'A text with your secret code from a trusted number gets a reply with the phone\'s GPS location as a Google Maps link',
      'Rings at full alarm volume even on silent, or locks the screen, on the same kind of secret text',
      'If someone puts in a different SIM, it texts your backup number from the new SIM, so you learn the new number',
      'No internet permission at all: only the owner\'s salted code hash and settings stay on the phone, and CI fails the build if that changes',
      'Strangers and wrong codes get no reply, commands are capped per hour, and the phone shows a notice whenever its location is sent',
    ],
    stack: ['Kotlin', 'Jetpack Compose', 'SMS', 'WorkManager', 'Device admin', 'GitHub Actions'],
    kind: 'Android app',
    explainer: {
      intro:
        'Rakshak answers plain text messages, so a browser can\'t run it. This is how a lost phone is found, rung or locked when it has no mobile data.',
      steps: [
        'Set up once on each phone: a secret code, up to five trusted numbers, and a backup number for SIM alerts.',
        'Lost phone? From a trusted phone, text it RAKSHAK, the code, and LOCATE, RING, STOP or LOCK.',
        'The phone checks the sender and the code, then replies by SMS with a map link, or rings, or locks.',
        'A new SIM in the phone sends one text to the backup number, from that new SIM, with its location.',
      ],
      note: 'Nothing works while the phone is off or in flight mode. It is installed directly, as Google Play does not allow SMS permissions for device locators.',
    },
    accent: '#3ddc97',
  },
  {
    id: 'ekatra',
    name: 'Ekatra',
    glyph: 'एकत्र',
    meaning: 'together',
    tagline: 'One recommendation feed across every streaming app you pay for.',
    points: [
      'Ranks Netflix, Prime Video, JioHotstar, SonyLIV and ZEE5 titles in a single feed, and each card says why it is there',
      'Content-based recommender that runs entirely in the browser, with a re-rank that stops one service from taking over',
      'Imports your Netflix viewing history from its CSV without uploading it anywhere',
      'Switches from a built-in demo catalog to live TMDB data with real posters and availability',
    ],
    stack: ['React 19', 'TypeScript', 'Vite', 'Vitest', 'oxlint'],
    kind: 'Static site',
    live: 'https://ekatra-streaming-hub.onrender.com',
    code: `${repo}/tree/main/ekatra-streaming-hub`,
    accent: '#ff5c8a',
  },
  {
    id: 'disha',
    name: 'Disha',
    glyph: 'दिशा',
    meaning: 'direction',
    tagline: 'A private course from senior frontend developer to forward deployed engineer, in short narrated animated lessons.',
    points: [
      'Every lesson plays like a short video: animated diagrams move one step per spoken line, with captions that highlight each word',
      'Narrated in a recorded, human-sounding voice, with play, pause, scene skipping, speed and a segmented scene bar',
      'Your turn moments pause the video for quick checks, guess the output then Run, flip cards, ordering and matching',
      'A Today screen with the next lesson, a streak, XP against a daily goal and levels; full written notes are one tab away',
      '96 lessons in 11 modules, 1,307 scenes, 18 kinds of animated diagram and 194 runnable Python and SQL scenes',
      'Python runs on Pyodide and SQL on PGlite in the page; progress stays in the browser and nothing leaves it',
    ],
    stack: ['React 19', 'TypeScript', 'Vite', 'Pyodide', 'PGlite', 'mermaid', 'Vitest', 'Playwright'],
    kind: 'Static site',
    demo: true,
    accent: '#e879f9',
  },
  {
    id: 'ank',
    name: 'Ank',
    glyph: 'अंक',
    meaning: 'an issue of a paper',
    tagline: "Today's Marathi epapers in one bilingual hub.",
    points: [
      'Sakal, Lokmat, Maharashtra Times, Loksatta, Pudhari, Punya Nagari and Tarun Bharat on one page',
      'City and date links open the exact edition where the publisher allows it',
      'Marathi dates with Devanagari numerals, and search that works in either script',
      'Tracks what you have read today, pins favourites and installs as a PWA',
    ],
    stack: ['React 19', 'TypeScript', 'Vite', 'Vitest', 'Fontsource'],
    kind: 'Static site',
    live: 'https://ank-marathi-epapers.onrender.com',
    code: `${repo}/tree/main/ank-marathi-epapers`,
    accent: '#ffb547',
  },
  {
    id: 'nirnay',
    name: 'Nirnay',
    glyph: 'निर्णय',
    meaning: 'decision',
    tagline: "Maharashtra's daily government resolutions, sorted, summarised and searchable.",
    points: [
      'A daily feed of new GRs from the state portal, filtered by department and topic such as DA, pay or transfers',
      'Short summaries of each order and its key figures, read from the GR PDF, in Marathi and English',
      'Alerts for your own keywords and departments, with a phone notification on Android',
      'Search inside the text of recent GRs, and a saved list for the ones you need again',
    ],
    stack: ['Expo', 'React Native', 'TypeScript', 'pdf.js', 'GitHub Actions'],
    kind: 'Static site',
    live: 'https://nirnay-gr-watcher.onrender.com',
    code: `${repo}/tree/main/nirnay-gr-watcher`,
    accent: '#e0894f',
  },
  {
    id: 'gad',
    name: 'Gad Passport',
    glyph: 'गड',
    meaning: 'fort',
    tagline: "A passport for Maharashtra's forts, stamped only when your GPS shows you at the top.",
    points: [
      'About 350 forts from OpenStreetMap and Wikidata, each with its outline or summit point, district and height',
      'A stamp only inside the fort with 50 m GPS accuracy or better; mock locations on Android are refused',
      'District-by-district progress and ranks from मावळा to सरनोबत, with a share card for WhatsApp and Instagram',
      'A friends\' leaderboard from passport links, with no accounts or server; Marathi and English',
    ],
    stack: ['Expo', 'React Native', 'TypeScript', 'OpenStreetMap', 'Wikidata'],
    kind: 'Static site',
    live: 'https://gad-passport.onrender.com',
    code: `${repo}/tree/main/gad-passport`,
    accent: '#d9b77e',
  },
  {
    id: 'shodh',
    name: 'Shodh',
    glyph: 'शोध',
    meaning: 'search',
    tagline: 'A live monitor that watches public paste sites for your keywords.',
    points: [
      'Checks every keyword against every paste and shows exactly which ones hit',
      'Any or all match modes, plus whole-word and case-sensitive toggles',
      'Express backend polls the sources and streams matches over Server-Sent Events',
      'Can route its HTML sources through Setu for rotating IPs',
    ],
    stack: ['React 19', 'TypeScript', 'Express', 'SSE', 'Vitest'],
    kind: 'Node web service',
    live: 'https://shodh-paste-monitor.onrender.com',
    code: `${repo}/tree/main/shodh-paste-monitor`,
    accent: '#6ff3ff',
  },
  {
    id: 'setu',
    name: 'Setu',
    glyph: 'सेतु',
    meaning: 'bridge',
    tagline: 'A pool of free proxies that actually work, behind one API.',
    points: [
      'Pulls open proxy lists and keeps only proxies that pass an HTTPS check without leaking your IP',
      'Rotates across the fastest proxies, retries on blocks and evicts repeat failures',
      'Browse through a proxy, call its fetch API from scrapers, or point apps at a local tunnel',
      'HTTPS only by default, with TLS end to end and certificates verified',
    ],
    stack: ['React 19', 'TypeScript', 'Node', 'Express', 'Vitest'],
    kind: 'Node web service',
    live: 'https://setu-proxy-hub.onrender.com',
    code: `${repo}/tree/main/setu-proxy-hub`,
    accent: '#b9a4ff',
  },
]

/** What to call an app with no live URL: an Android app, or a web app kept private. */
export const offlineLabel = (p: Project) => (p.kind === 'Android app' ? 'Android app' : 'Private web app')

/** Projects with a live web URL to ping and open. */
export const webProjects = projects.filter((p): p is Project & { live: string } => Boolean(p.live))

export const stack = [
  'React 19',
  'TypeScript',
  'Next.js',
  'Vite',
  'Webpack Module Federation',
  'Micro-frontends',
  'Design systems',
  'styled-components',
  'Storybook',
  'React Testing Library',
  'Vitest',
  'Express',
  'Server-Sent Events',
  'Kotlin',
  'Android',
  'Sentry',
  'GitHub Actions',
  'Jenkins',
  'Render',
  'PWA',
]
