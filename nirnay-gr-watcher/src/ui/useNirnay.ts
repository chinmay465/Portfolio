import { useCallback, useEffect, useMemo, useState } from 'react';
import type { DayFile, FeedIndex, Gr } from '../core/types';
import { cachedIndex, fetchIndex, flatten, loadDays, pruneCache } from '../data/feedClient';
import { DEFAULT_SETTINGS, loadSaved, loadSettings, saveSaved, saveSettings, type Settings } from '../data/settings';

/** Days loaded when the app opens. Search can reach further back. */
export const FEED_DAYS = 14;

export type Status = 'loading' | 'ready' | 'offline' | 'error';

export function useNirnay() {
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS);
  const [saved, setSavedState] = useState<Gr[]>([]);
  const [index, setIndex] = useState<FeedIndex | null>(null);
  const [days, setDays] = useState<DayFile[]>([]);
  const [status, setStatus] = useState<Status>('loading');
  const [loadedDays, setLoadedDays] = useState(FEED_DAYS);

  const load = useCallback(async () => {
    try {
      const idx = await fetchIndex();
      setIndex(idx);
      setDays(await loadDays(idx.days.slice(0, FEED_DAYS), true));
      setLoadedDays(FEED_DAYS);
      setStatus('ready');
      pruneCache(idx).catch(() => {});
    } catch {
      const idx = await cachedIndex();
      if (idx) {
        setIndex(idx);
        setDays(await loadDays(idx.days.slice(0, FEED_DAYS), false));
        setStatus('offline');
      } else setStatus('error');
    }
  }, []);

  const refresh = useCallback(async () => {
    setStatus('loading');
    await load();
  }, [load]);

  useEffect(() => {
    (async () => {
      setSettingsState(await loadSettings());
      setSavedState(await loadSaved());
      await load();
    })();
  }, [load]);

  /** Loads more days for search (up to everything the feed keeps). */
  const ensureDays = useCallback(
    async (n: number) => {
      if (!index || n <= loadedDays) return;
      setDays(await loadDays(index.days.slice(0, n), status === 'ready'));
      setLoadedDays(n);
    },
    [index, loadedDays, status],
  );

  const setSettings = useCallback((update: (s: Settings) => Settings) => {
    setSettingsState((prev) => {
      const next = update(prev);
      saveSettings(next).catch(() => {});
      return next;
    });
  }, []);

  const toggleSaved = useCallback((gr: Gr) => {
    setSavedState((prev) => {
      const next = prev.some((g) => g.code === gr.code) ? prev.filter((g) => g.code !== gr.code) : [gr, ...prev];
      saveSaved(next).catch(() => {});
      return next;
    });
  }, []);

  const items = useMemo(() => flatten(days), [days]);
  const feedItems = useMemo(() => flatten(days.slice(0, FEED_DAYS)), [days]);

  return { settings, setSettings, saved, toggleSaved, index, days, items, feedItems, status, refresh, ensureDays, loadedDays };
}

export type Nirnay = ReturnType<typeof useNirnay>;
