import type { CSSProperties } from 'react'
import type { ProviderId } from '../types.ts'

export interface Provider {
  id: ProviderId
  name: string
  /** Short label for the corner badge on a card. */
  short: string
  /** Badge and button colour. */
  color: string
  /** Text colour on `color`, picked for at least 4.5:1 contrast. */
  ink: string
  home: string
  /** Builds a search URL on the service, for services whose search link works when opened from outside. */
  search?: (query: string) => string
  /** Matches the provider's name in TMDB's watch-provider list for India. */
  tmdbName: RegExp
}

export const PROVIDERS: Provider[] = [
  {
    id: 'netflix',
    name: 'Netflix',
    short: 'NETFLIX',
    color: '#d81f26',
    ink: '#ffffff',
    home: 'https://www.netflix.com/',
    tmdbName: /^netflix$/i,
  },
  {
    id: 'prime',
    name: 'Prime Video',
    short: 'PRIME',
    color: '#1774c7',
    ink: '#ffffff',
    home: 'https://www.primevideo.com/',
    search: (q) => `https://www.primevideo.com/search?phrase=${encodeURIComponent(q)}`,
    tmdbName: /^amazon prime video$/i,
  },
  {
    id: 'jiohotstar',
    name: 'JioHotstar',
    short: 'HOTSTAR',
    color: '#2f55d4',
    ink: '#ffffff',
    home: 'https://www.hotstar.com/in',
    tmdbName: /hotstar/i,
  },
  {
    id: 'sonyliv',
    name: 'SonyLIV',
    short: 'SONYLIV',
    color: '#c99a2e',
    ink: '#1a1406',
    home: 'https://www.sonyliv.com/',
    tmdbName: /^sony ?liv$/i,
  },
  {
    id: 'zee5',
    name: 'ZEE5',
    short: 'ZEE5',
    color: '#8b3fd9',
    ink: '#ffffff',
    home: 'https://www.zee5.com/',
    tmdbName: /^zee5$/i,
  },
]

export const PROVIDER_BY_ID = Object.fromEntries(PROVIDERS.map((p) => [p.id, p])) as Record<
  ProviderId,
  Provider
>

/** CSS variables for anything drawn in a service's colour: `--tint` for the fill, `--on-tint` for text on it. */
export function tintStyle(id: ProviderId): CSSProperties {
  const p = PROVIDER_BY_ID[id]
  return { '--tint': p.color, '--on-tint': p.ink } as CSSProperties
}
