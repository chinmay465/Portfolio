import * as Location from 'expo-location';
import { Platform } from 'react-native';
import type { Fix } from '../core/types';

export type LocateResult = { ok: true; fix: Fix } | { ok: false; error: 'permission' | 'unavailable' };

interface Reading {
  lat: number;
  lng: number;
  accuracy: number | null;
  mocked: boolean;
  at: number;
}

/**
 * The browser's own reading. expo-location's web version asks with maximumAge: Infinity, so it
 * would hand back the first position of the session forever; a stamp needs a fresh one.
 */
function browserReading(): Promise<Reading> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          accuracy: p.coords.accuracy ?? null,
          mocked: false,
          at: p.timestamp,
        }),
      (e) => reject(e),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 },
    );
  });
}

async function phoneReading(): Promise<Reading> {
  const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.BestForNavigation });
  return {
    lat: loc.coords.latitude,
    lng: loc.coords.longitude,
    accuracy: loc.coords.accuracy ?? null,
    mocked: loc.mocked === true,
    at: loc.timestamp,
  };
}

/**
 * One fresh, high-accuracy GPS reading. Waits for a better reading for a few seconds when
 * the first one is coarse, since a phone's first fix after waking is often 100 m+ off.
 */
export async function locate(): Promise<LocateResult> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== 'granted') return { ok: false, error: 'permission' };
  const read = Platform.OS === 'web' ? browserReading : phoneReading;
  try {
    let best: Reading | null = null;
    for (let i = 0; i < 3; i++) {
      const r = await read();
      if (!best || (r.accuracy ?? 1e9) < (best.accuracy ?? 1e9)) best = r;
      if ((best.accuracy ?? 1e9) <= 20) break;
    }
    const b = best!;
    return {
      ok: true,
      fix: {
        lat: b.lat,
        lng: b.lng,
        accuracy: b.accuracy == null ? null : Math.round(b.accuracy),
        mocked: b.mocked,
        // The browser and some phones give the time of the reading; never trust a future one.
        at: Math.min(b.at || Date.now(), Date.now()),
      },
    };
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}
