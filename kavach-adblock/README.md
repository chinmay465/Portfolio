# Kavach — system-wide ad blocker for Android

Kavach blocks ads and trackers in every app on the phone by running a local VPN. It doesn't need root and doesn't send your traffic to any outside server.

## How it works

```
 any app ──DNS lookup──▶ [ Kavach local VPN ] ──blocked?──▶ NXDOMAIN (ad never loads)
                                  │
                                  └──allowed──▶ encrypted DoH (Cloudflare → Quad9) ──▶ real answer back to app
 any app ──all other traffic──▶ normal Wi-Fi / mobile data (never touches Kavach)
```

- `VpnService` creates a tun interface whose **DNS server is a virtual address** (`10.111.222.53`) that exists only inside the tunnel. Only that one address is routed into the tunnel.
- Android sends every app's DNS lookups to the VPN's DNS server, so Kavach sees all of them. Video, downloads and the rest of the traffic go straight to the network, so the phone keeps full speed and the battery cost is close to zero.
- Each query's domain is checked against the blocklist, and a listed domain also covers its subdomains. Blocked domains get an NXDOMAIN reply. Allowed queries are forwarded over **DNS-over-HTTPS** to Cloudflare, with Quad9 as the fallback, and the answer is sent back to the app. If Cloudflare doesn't answer, Kavach skips it for 30 seconds and sends lookups straight to Quad9, then checks Cloudflare again with a single lookup. A lookup that waits more than 4 seconds for its turn is dropped, since by then the app has already asked again. Kavach's own traffic is excluded from the VPN, so these requests can't loop back into it.
- The blocklist is a bundled starter list merged with [StevenBlack/hosts](https://github.com/StevenBlack/hosts) (about 76k ad and malware domains). The full list downloads on first launch and again whenever you tap **Update list**. If a download fails, Kavach keeps using the list it already has.

## Features

- One-tap on/off, plus a persistent notification with a **Stop** action
- Live counters for blocked domains, total lookups and blocklist size
- A "Recently blocked" list: tap a domain to **allow** it when an app breaks
- **Block domain**: add any ad server yourself. Your blocks win over the downloaded list and over allows, and cover subdomains. Wildcards work too: `rr*---sn-ccoa-*.googlevideo.com` blocks every server in that group (`*` matches within one part of the name, and the last two parts must be written out). Shared suffixes such as `co.in`, `gov.in` or `co.uk` are rejected, since they would block every site under them; block the specific site (`amazon.co.in`) instead
- **Live lookups** (off by default): shows every domain apps look up right now, so you can spot an app's ad server and tap to block it
- **My rules**: everything you've blocked or allowed, tap a rule to remove it
- **Export / Clear**: share the list on screen as text (newest first, ✕ = blocked). Tap **Clear**, use one app, then **Export** to get that app's lookups
- Works with Android's **Always-on VPN** (Settings → Network → VPN → Kavach → Always-on), so it survives reboots

## Privacy

Kavach sees every domain your apps look up, so it's built to keep none of it:

- **Nothing is stored or uploaded.** There are no analytics, ads or crash-reporting SDKs, and no server of our own. The only network calls are DoH lookups and the blocklist download.
- **Lookups are encrypted.** With plain DNS, your Wi-Fi owner or carrier can read every domain you look up. With DoH they only see a connection to Cloudflare or Quad9, and both state they don't store your IP address with your queries. There is no plaintext fallback.
- **Nothing reaches the logs.** Domains are never written to logcat, files or the database. By default the only domain record is the "Recently blocked" list (the last 50 *blocked* domains, in memory only), which disappears when the app process ends. Allowed lookups are only counted.
- **Live lookups are opt-in.** The switch is off on every app start. While it's on, the last 500 looked-up domains are kept in memory so you can see them, and turning it off wipes them. They're never saved to storage, and they leave the app only when you tap **Export** and pick where to share them.
- **Your rules stay on the phone.** Domains you block or allow are stored in the app's private storage, and they're excluded from backups.
- **Other apps can't reach in.** The VPN service needs `BIND_VPN_SERVICE`, which only the system holds. The only exported components are the launcher entries (the main screen, **Kavach On** and **Kavach Off**), and they take no input. There are no listening sockets, no content providers and no shared storage.
- **No backups.** `allowBackup=false` plus data-extraction rules keep the allowlist out of cloud backups and phone-to-phone transfers. Cleartext HTTP is disabled.
- **A generic User-Agent.** Requests send `Kavach` instead of Android's default, which names your phone model and Android version.

CI enforces this on every build: `scripts/privacy-check.sh` inspects the final APK and fails if it gains a permission, an exported component, code from a tracking SDK or a network endpoint that hasn't been reviewed.

## Build

Requirements: Android Studio (Ladybug or newer) or JDK 17 + Android SDK 35.

```bash
./gradlew assembleDebug        # APK → app/build/outputs/apk/debug/app-debug.apk
./gradlew testDebugUnitTest    # packet, blocklist, rule and DoH unit tests
```

**From GitHub instead of a PC:** the repo's CI (`.github/workflows/ci.yml`, job `kavach`) runs the tests and builds the APK on every push and PR. Download `kavach-debug-apk` from the run's **Artifacts** section, unzip it and install `app-debug.apk` (allow installing from unknown sources).

## Project layout

| File | Role |
|---|---|
| `vpn/AdBlockVpnService.kt` | Sets up the VPN, the foreground notification and start/stop |
| `vpn/DnsTunnel.kt` | Polls and reads the tun fd; blocks or forwards each query |
| `vpn/DnsDecision.kt` | Whether a query is blocked or forwarded |
| `vpn/DnsLoop.kt` | The DNS thread: loads the list, then polls until stopped |
| `vpn/DohClient.kt` | DNS-over-HTTPS upstream (Cloudflare, then Quad9), no plaintext fallback |
| `vpn/Packets.kt` | IPv4/UDP/DNS parsing and reply building, including checksums |
| `vpn/DomainSet.kt` | Hosts-file parser and subdomain-aware matching |
| `vpn/DomainRules.kt` | How your blocks and allows combine with the list; checks typed domains and patterns |
| `vpn/Blocklist.kt` | Loads and downloads the list; stores your blocks and allows |
| `vpn/AdBlockState.kt` | StateFlows shared by the service and the UI |
| `MainActivity.kt` | The single screen |
| `QuickToggleActivity.kt` | The invisible **Kavach On** / **Kavach Off** launcher entries |

## Turn on automatically when an app opens

Kavach adds two extra icons, **Kavach On** and **Kavach Off**. Each switches protection and closes immediately, without opening a screen. Automation apps can open them. On a Samsung phone with **Modes and Routines**:

1. Open Modes and Routines → **Routines** → **+**.
2. **If:** App opened → **JioHotstar**.
3. **Then:** Apps → Open an app → **Kavach On**.
4. To turn it off afterwards, add **Kavach Off** as the action that runs when the routine ends, if your One UI version offers that.

The first time, open Kavach and tap **Turn on** once to allow its VPN. Or use **Always-on VPN** (Settings → Connections → More connection settings → VPN → ⚙️ Kavach) to keep it on all the time. Kavach only handles DNS lookups, so that costs almost no battery.

Like any launcher icon, other apps can start these two entries too. They only switch protection on or off and take no input.

## Finding an app's ad server

1. Turn on **Show live lookups**.
2. Force-stop the app (long-press its icon → App info → Force stop), then open it and wait for an ad.
3. Look for domains with `ads`, `adserver`, `pubads` or `vast` in the name that showed up when the ad loaded. Tap one and choose **Block**.
4. Force-stop the app again and check. If the app stops working, allow the domain again from **My rules**.

## Known limits (true of every DNS-based blocker)

- **Private DNS:** if Settings → Private DNS is set to a specific hostname, Android sends DNS over TLS straight to that host and Kavach never sees it. Set it to *Off* or *Automatic*.
- **Chrome "Secure DNS"** and some apps use their own DNS-over-HTTPS, which bypasses the VPN. Turn off Secure DNS in Chrome settings.
- **YouTube, Instagram and Google Search/Discover ads** come from the same domains as the real content, so DNS blocking can't remove them without breaking the app. Video ads stitched into a live stream (common in live sport) can't be removed either.
- Only one VPN can run at a time. Starting another VPN app turns Kavach off.
- DNS over TCP isn't handled. It's rare and only used for oversized answers.
- **Hotel or airport Wi-Fi sign-in pages:** DoH can't connect until you've signed in, so turn Kavach off, sign in, then turn it back on. The same applies on networks that block Cloudflare and Quad9.

## Ideas for v2

- A Quick Settings tile to toggle from the notification shade
- Extra blocklist sources (AdGuard DNS filter, OISD) chosen in settings
- A per-app log of which app asked for which domain, using `ConnectivityManager.getConnectionOwnerUid`
