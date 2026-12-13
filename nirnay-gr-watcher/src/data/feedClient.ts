import AsyncStorage from '@react-native-async-storage/async-storage';
import type { DayEntry, DayFile, FeedIndex, Gr } from '../core/types';

/**
 * The feed is plain JSON on the `nirnay-data` branch of the Portfolio repo, refreshed by the
 * nirnay-feed workflow. raw.githubusercontent.com allows cross-origin reads, so the web build
 * can fetch it too.
 */
export const FEED_BASE =
  process.env.EXPO_PUBLIC_FEED_BASE || 'https://raw.githubusercontent.com/chinmay465/portfolio/nirnay-data';

const CACHE_PREFIX = 'nirnay:day:';
const INDEX_KEY = 'nirnay:index';

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function cachedIndex(): Promise<FeedIndex | null> {
  const raw = await AsyncStorage.getItem(INDEX_KEY);
  return raw ? (JSON.parse(raw) as FeedIndex) : null;
}

export async function fetchIndex(): Promise<FeedIndex> {
  const index = await getJson<FeedIndex>(`${FEED_BASE}/index.json?t=${Date.now()}`);
  await AsyncStorage.setItem(INDEX_KEY, JSON.stringify(index));
  return index;
}

/**
 * Day files, from the cache when its count matches the index, otherwise from the network.
 * A day that fails to load comes from the cache if there is one, and is skipped otherwise.
 */
export async function loadDays(entries: DayEntry[], online: boolean): Promise<DayFile[]> {
  const out = await Promise.all(
    entries.map(async (entry) => {
      const key = CACHE_PREFIX + entry.date;
      const cachedRaw = await AsyncStorage.getItem(key);
      const cached = cachedRaw ? (JSON.parse(cachedRaw) as DayFile) : null;
      if (cached && (cached.items.length === entry.count || !online)) return cached;
      try {
        const day = await getJson<DayFile>(`${FEED_BASE}/${entry.file}?n=${entry.count}`);
        await AsyncStorage.setItem(key, JSON.stringify(day));
        return day;
      } catch {
        return cached;
      }
    }),
  );
  return out.filter((d): d is DayFile => d !== null);
}

/** Drops cached day files that the index no longer lists. */
export async function pruneCache(index: FeedIndex): Promise<void> {
  const keep = new Set(index.days.map((d) => CACHE_PREFIX + d.date));
  const keys = await AsyncStorage.getAllKeys();
  const stale = keys.filter((k) => k.startsWith(CACHE_PREFIX) && !keep.has(k));
  if (stale.length) await AsyncStorage.multiRemove(stale);
}

export function flatten(days: DayFile[]): Gr[] {
  return days.flatMap((d) => d.items);
}
