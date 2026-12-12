import { PROVIDER_BY_ID } from '../data/providers.ts'
import type { ProviderId, Signals, Source, Title } from '../types.ts'

/**
 * Shape checks for what Ekatra keeps in localStorage. A saved value that fails its check
 * (hand-edited, from an older version, or naming a service that no longer exists) is
 * replaced by the default for that key alone, instead of crashing the app on every visit.
 *
 * Lists the user built up (services, reactions, saved titles) are cleaned instead: a bad
 * entry is dropped and the rest is kept, so one stale item can't wipe them all.
 */

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')
const isPlayCount = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0

export const isProviderId = (v: unknown): v is ProviderId => typeof v === 'string' && Object.hasOwn(PROVIDER_BY_ID, v)

export const isTheme = (v: unknown): v is 'dark' | 'light' => v === 'dark' || v === 'light'

export const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean'

export const isSource = (v: unknown): v is Source =>
  isObject(v) && (v.mode === 'demo' || (v.mode === 'tmdb' && typeof v.key === 'string' && v.key.trim() !== ''))

/** The fields the feed, cards and title sheet read without a fallback. */
export const isTitle = (v: unknown): v is Title =>
  isObject(v) &&
  typeof v.id === 'string' &&
  typeof v.name === 'string' &&
  (v.kind === 'series' || v.kind === 'film') &&
  typeof v.year === 'number' &&
  isStringArray(v.genres) &&
  typeof v.language === 'string' &&
  Array.isArray(v.providers) &&
  v.providers.every(isProviderId) &&
  typeof v.overview === 'string' &&
  typeof v.popularity === 'number'

/** Chosen services, without any that no longer exist. Not a list at all: undefined. */
export function cleanServices(v: unknown): ProviderId[] | undefined {
  return Array.isArray(v) ? [...new Set(v.filter(isProviderId))] : undefined
}

const cleanIds = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

/** Reactions, keeping every well-formed id and play count. Not an object at all: undefined. */
export function cleanSignals(v: unknown): Signals | undefined {
  if (!isObject(v)) return undefined
  return {
    liked: cleanIds(v.liked),
    disliked: cleanIds(v.disliked),
    watchlist: cleanIds(v.watchlist),
    watched: isObject(v.watched)
      ? Object.fromEntries(Object.entries(v.watched).filter((e): e is [string, number] => isPlayCount(e[1])))
      : {},
  }
}

/**
 * Titles the user reacted to, keyed by id, so live-mode titles survive a reload. Keeps each
 * whole title filed under its own id. Not an object at all: undefined.
 */
export function cleanLibrary(v: unknown): Record<string, Title> | undefined {
  if (!isObject(v)) return undefined
  return Object.fromEntries(Object.entries(v).filter((e): e is [string, Title] => isTitle(e[1]) && e[1].id === e[0]))
}
