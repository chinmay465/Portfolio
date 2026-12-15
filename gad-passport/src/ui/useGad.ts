import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { mergeBackup, type BackupData } from '../core/backup';
import { encodePassport } from '../core/friendCode';
import { addStamp, upsertFriend } from '../core/passport';
import type { Fort, FortData, Friend, Lang, Stamp } from '../core/types';
import fortData from '../data/forts.json';
import { EMPTY, load, save, type Saved } from '../data/store';

export const DATA = fortData as FortData;
export const FORTS_BY_ID = new Map<string, Fort>(DATA.forts.map((f) => [f.id, f]));

const today = () => new Date().toISOString().slice(0, 10);

export function useGad() {
  const [saved, setSaved] = useState<Saved>(EMPTY);
  const [ready, setReady] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    load().then((s) => {
      setSaved(s);
      setReady(true);
    });
    // On the web, stamps live in the browser's storage. Ask it not to clear them when space
    // runs low (installed apps usually get this; the backup code covers the rest).
    if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
      navigator.storage?.persist?.().catch(() => false);
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (first.current) {
      first.current = false;
      return;
    }
    save(saved).catch(() => {});
  }, [saved, ready]);

  const stampedIds = useMemo(() => new Set(saved.stamps.map((s) => s.fortId)), [saved.stamps]);
  const stampOf = useCallback((id: string) => saved.stamps.find((s) => s.fortId === id), [saved.stamps]);

  const setLang = useCallback((lang: Lang) => setSaved((s) => ({ ...s, lang })), []);
  const setName = useCallback((name: string) => setSaved((s) => ({ ...s, name })), []);
  const stamp = useCallback((st: Stamp) => setSaved((s) => ({ ...s, stamps: addStamp(s.stamps, st) })), []);
  const addFriend = useCallback((f: Friend) => setSaved((s) => ({ ...s, friends: upsertFriend(s.friends, f) })), []);
  const removeFriend = useCallback(
    (name: string) => setSaved((s) => ({ ...s, friends: s.friends.filter((f) => f.name !== name) })),
    [],
  );
  /** Adds a backup to this passport; returns how many forts it brought in. */
  const restore = useCallback(
    (b: BackupData) => {
      const merged = mergeBackup(saved, b, (id) => FORTS_BY_ID.has(id));
      setSaved((s) => ({ ...s, ...mergeBackup(s, b, (id) => FORTS_BY_ID.has(id)) }));
      return merged.stamps.length - saved.stamps.length;
    },
    [saved],
  );
  const clearStamps = useCallback(() => setSaved((s) => ({ ...s, stamps: [] })), []);

  const code = useMemo(
    () => encodePassport({ name: saved.name || '?', fortIds: [...stampedIds], asOf: today() }),
    [saved.name, stampedIds],
  );

  return {
    ready,
    saved,
    lang: saved.lang,
    stampedIds,
    stampOf,
    code,
    setLang,
    setName,
    stamp,
    addFriend,
    removeFriend,
    restore,
    clearStamps,
  };
}

export type Gad = ReturnType<typeof useGad>;
