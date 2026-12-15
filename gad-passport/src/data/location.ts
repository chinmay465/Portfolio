import * as Location from 'expo-location';
import type { Fix } from '../core/types';

export type LocateResult = { ok: true; fix: Fix } | { ok: false; error: 'permission' | 'unavailable' };

/**
 * One fresh, high-accuracy GPS reading. Waits for a better reading for a few seconds when
 * the first one is coarse, since a phone's first fix after waking is often 100 m+ off.
 */
export async function locate(): Promise<LocateResult> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== 'granted') return { ok: false, error: 'permission' };
  try {
    let best: Location.LocationObject | null = null;
    for (let i = 0; i < 3; i++) {
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.BestForNavigation });
      if (!best || (loc.coords.accuracy ?? 1e9) < (best.coords.accuracy ?? 1e9)) best = loc;
      if ((best.coords.accuracy ?? 1e9) <= 20) break;
    }
    const b = best!;
    return {
      ok: true,
      fix: {
        lat: b.coords.latitude,
        lng: b.coords.longitude,
        accuracy: b.coords.accuracy == null ? null : Math.round(b.coords.accuracy),
        mocked: b.mocked === true,
        // The browser and some phones give the time of the reading; never trust a future one.
        at: Math.min(b.timestamp || Date.now(), Date.now()),
      },
    };
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}
