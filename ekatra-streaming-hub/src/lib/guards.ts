import { PROVIDER_BY_ID } from '../data/providers.ts'
import type { ProviderId, Signals, Source, Title } from '../types.ts'

/**
 * Shape checks for what Ekatra keeps in localStorage. A saved value that fails its check
 * (hand-edited, from an older version, or naming a service that no longer exists) is
 * replaced by the default for that key alone, instead of crashing the app on every visit.
 */

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')

export const isProviderId = (v: unknown): v is ProviderId => typeof v === 'string' && Object.hasOwn(PROVIDER_BY_ID, v)

export const isTheme = (v: unknown): v is 'dark' | 'light' => v === 'dark' || v === 'light'

export const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean'

export const isServices = (v: unknown): v is ProviderId[] => Array.isArray(v) && v.every(isProviderId)

export const isSource = (v: unknown): v is Source =>
  isObject(v) && (v.mode === 'demo' || (v.mode === 'tmdb' && typeof v.key === 'string' && v.key.trim() !== ''))

export const isSignals = (v: unknown): v is Signals =>
  isObject(v) &&
  isStringArray(v.liked) &&
  isStringArray(v.disliked) &&
  isStringArray(v.watchlist) &&
  isObject(v.watched) &&
  Object.values(v.watched).every((n) => typeof n === 'number' && Number.isFinite(n) && n > 0)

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

/** Titles the user reacted to, keyed by id, so live-mode titles survive a reload. */
export const isLibrary = (v: unknown): v is Record<string, Title> =>
  isObject(v) && Object.entries(v).every(([id, t]) => isTitle(t) && t.id === id)
