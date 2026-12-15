import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { RULES } from '../core/geo';
import { GPS_WAIT, gpsDone } from '../core/gpsWait';
import type { Fix } from '../core/types';

export type LocateError = 'permission' | 'off' | 'unavailable' | 'cancelled';
export type LocateResult = { ok: true; fix: Fix } | { ok: false; error: LocateError };

export interface GpsProgress {
  /** Best accuracy so far in metres, or null before the first reading. */
  accuracy: number | null;
  seconds: number;
}

interface Reading {
  lat: number;
  lng: number;
  accuracy: number | null;
  mocked: boolean;
  at: number;
}

type Stop = () => void;

/**
 * Live readings from the browser. expo-location's web version asks with maximumAge: Infinity,
 * which hands back the first position of the session forever, so this asks for fresh ones.
 */
function watchBrowser(onReading: (r: Reading) => void, onError: () => void): Stop {
  const id = navigator.geolocation.watchPosition(
    (p) =>
      onReading({
        lat: p.coords.latitude,
        lng: p.coords.longitude,
        accuracy: p.coords.accuracy ?? null,
        mocked: false,
        at: p.timestamp,
      }),
    (e) => {
      // A timeout just means no fix yet; keep waiting. Anything else is final.
      if (e.code !== e.TIMEOUT) onError();
    },
    { enableHighAccuracy: true, maximumAge: 0, timeout: GPS_WAIT.maxMs },
  );
  return () => navigator.geolocation.clearWatch(id);
}

/** Live GPS readings on the phone. Needs no mobile network: GPS works from satellites alone. */
async function watchPhone(onReading: (r: Reading) => void): Promise<Stop> {
  const sub = await Location.watchPositionAsync(
    { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 },
    (loc) =>
      onReading({
        lat: loc.coords.latitude,
        lng: loc.coords.longitude,
        accuracy: loc.coords.accuracy ?? null,
        mocked: loc.mocked === true,
        at: loc.timestamp,
      }),
  );
  return () => sub.remove();
}

/**
 * Listens to GPS until a good enough fix arrives (see GPS_WAIT), reporting progress every
 * second, and returns the most accurate fresh reading. Works offline.
 */
export async function locate(onProgress?: (p: GpsProgress) => void, signal?: AbortSignal): Promise<LocateResult> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== 'granted') return { ok: false, error: 'permission' };
  if (Platform.OS !== 'web' && !(await Location.hasServicesEnabledAsync())) return { ok: false, error: 'off' };

  return new Promise<LocateResult>((resolve) => {
    const started = Date.now();
    // Keep every fresh reading; the best one is chosen among those still under two minutes old,
    // so a long wait never ends on a reading the stamp check would call stale.
    let readings: Reading[] = [];
    const freshBest = (): Reading | null => {
      const now = Date.now();
      readings = readings.filter((r) => now - r.at <= RULES.maxAgeMs - 5_000);
      let best: Reading | null = null;
      for (const r of readings) {
        if (!best || (r.accuracy ?? Infinity) <= (best.accuracy ?? Infinity)) best = r;
      }
      return best;
    };
    let mocked = false;
    let stop: Stop | null = null;
    let finished = false;

    const finish = (r: LocateResult) => {
      if (finished) return;
      finished = true;
      clearInterval(tick);
      stop?.();
      signal?.removeEventListener('abort', onAbort);
      resolve(r);
    };
    const fromBest = (): LocateResult => {
      const best = freshBest();
      if (!best) return { ok: false, error: 'unavailable' };
      return {
        ok: true,
        fix: {
          lat: best.lat,
          lng: best.lng,
          accuracy: best.accuracy == null ? null : Math.round(best.accuracy),
          // If any reading in this check came from a mock-location app, the check fails.
          mocked,
          // Some phones and browsers give the reading's time; never trust a future one.
          at: Math.min(best.at || Date.now(), Date.now()),
        },
      };
    };
    const step = () => {
      const elapsed = Date.now() - started;
      const acc = freshBest()?.accuracy ?? null;
      onProgress?.({ accuracy: acc == null ? null : Math.round(acc), seconds: Math.floor(elapsed / 1000) });
      if (gpsDone(acc, elapsed)) finish(fromBest());
    };
    const onReading = (r: Reading) => {
      // Skip a cached position from earlier (somewhere else); only fresh readings count.
      if (Date.now() - r.at > RULES.maxAgeMs) return;
      if (r.mocked) mocked = true;
      readings.push(r);
      step();
    };
    const onAbort = () => finish({ ok: false, error: 'cancelled' });
    signal?.addEventListener('abort', onAbort);
    const tick = setInterval(step, 1000);

    try {
      if (Platform.OS === 'web') {
        stop = watchBrowser(onReading, () => finish({ ok: false, error: 'unavailable' }));
      } else {
        watchPhone(onReading).then(
          (s) => (finished ? s() : (stop = s)),
          () => finish({ ok: false, error: 'unavailable' }),
        );
      }
    } catch {
      finish({ ok: false, error: 'unavailable' });
    }
  });
}
