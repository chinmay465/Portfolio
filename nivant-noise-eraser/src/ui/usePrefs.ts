import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import type { CleanSettings } from '../../modules/nivant-audio';
import { clampSettings, DEFAULT_PREFS, parsePrefs, type Lang, type Prefs } from '../core/settings';

const KEY = 'nivant:prefs';

export function usePrefs() {
  // null until read, so the defaults never overwrite what was stored.
  const [prefs, setPrefs] = useState<Prefs | null>(null);

  useEffect(() => {
    (async () => {
      try {
        setPrefs(parsePrefs(await AsyncStorage.getItem(KEY)));
      } catch {
        setPrefs(DEFAULT_PREFS);
      }
    })();
  }, []);

  useEffect(() => {
    if (!prefs) return;
    (async () => {
      try {
        await AsyncStorage.setItem(KEY, JSON.stringify(prefs));
      } catch {
        // Not remembered next time; nothing else depends on it.
      }
    })();
  }, [prefs]);

  const setLang = useCallback((lang: Lang) => setPrefs((p) => p && { ...p, lang }), []);
  const change = useCallback(
    (patch: Partial<CleanSettings>) =>
      setPrefs((p) => p && { ...p, settings: clampSettings({ ...p.settings, ...patch }) }),
    [],
  );

  return { prefs, setLang, change };
}
