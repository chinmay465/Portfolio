import type { Fix, Fort, LatLng } from './types';

const R = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in metres. */
export function distance(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const dLat = rad(bLat - aLat);
  const dLng = rad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function inPolygon(lat: number, lng: number, ring: LatLng[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [yi, xi] = ring[i];
    const [yj, xj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Metres from a point to the nearest edge of a ring (0 if inside). Flat-earth maths, fine at fort scale. */
export function distanceToZone(lat: number, lng: number, ring: LatLng[]): number {
  if (ring.length < 3) return ring.length ? Math.min(...ring.map(([a, b]) => distance(lat, lng, a, b))) : Infinity;
  if (inPolygon(lat, lng, ring)) return 0;
  const kx = Math.cos(rad(lat)) * ((Math.PI * R) / 180);
  const ky = (Math.PI * R) / 180;
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = (ring[j][1] - lng) * kx;
    const ay = (ring[j][0] - lat) * ky;
    const bx = (ring[i][1] - lng) * kx;
    const by = (ring[i][0] - lat) * ky;
    const dx = bx - ax;
    const dy = by - ay;
    const len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

/** How far the reading is from counting as "on the fort", in metres. 0 means inside. */
export function distanceFromFort(fort: Fort, lat: number, lng: number): number {
  if (fort.zone) return distanceToZone(lat, lng, fort.zone);
  return Math.max(0, distance(lat, lng, fort.lat, fort.lng) - fort.radius);
}

export const RULES = {
  /** Worst GPS accuracy accepted for a stamp, in metres. */
  maxAccuracy: 50,
  /** Margin around a fort outline: walls are drawn on the edge, and GPS wobbles. */
  zoneMargin: 60,
  /** A reading older than this is not used for a stamp. */
  maxAgeMs: 2 * 60_000,
} as const;

export type StampCheck =
  | { ok: true; fort: Fort }
  | { ok: false; reason: 'mocked' | 'accuracy' | 'stale' | 'far'; fort: Fort; metres: number };

/** Whether a GPS reading earns a stamp for this fort. */
export function checkStamp(fort: Fort, fix: Fix, now = Date.now()): StampCheck {
  const metres = Math.round(distanceFromFort(fort, fix.lat, fix.lng));
  if (fix.mocked) return { ok: false, reason: 'mocked', fort, metres };
  if (now - fix.at > RULES.maxAgeMs) return { ok: false, reason: 'stale', fort, metres };
  if (fix.accuracy == null || fix.accuracy > RULES.maxAccuracy) return { ok: false, reason: 'accuracy', fort, metres };
  const margin = fort.zone ? RULES.zoneMargin : 0;
  if (metres > margin) return { ok: false, reason: 'far', fort, metres: metres - margin };
  return { ok: true, fort };
}

export interface Nearby {
  fort: Fort;
  /** Straight-line metres to the fort's top. */
  metres: number;
}

/** Forts nearest to a point, closest first. */
export function nearest(forts: Fort[], lat: number, lng: number, limit = 10): Nearby[] {
  return forts
    .map((fort) => ({ fort, metres: Math.round(distance(lat, lng, fort.lat, fort.lng)) }))
    .sort((a, b) => a.metres - b.metres)
    .slice(0, limit);
}

/** "350 m" or "12.4 km" (Marathi digits stay Latin: they read better at small sizes). */
export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  if (m < 100_000) return `${(m / 1000).toFixed(1)} km`;
  return `${Math.round(m / 1000)} km`;
}

/**
 * The stamp check for the fort the reading is closest to belonging to: a fort that passes
 * if there is one (the nearest such), else the one whose stamp area is nearest.
 */
export function bestCheck(forts: Fort[], fix: Fix, now = Date.now()): StampCheck | null {
  const near = nearest(forts, fix.lat, fix.lng, 25);
  if (!near.length) return null;
  const checks = near.map((n) => checkStamp(n.fort, fix, now));
  const pass = checks.find((c) => c.ok);
  if (pass) return pass;
  const edge = (c: StampCheck) => distanceFromFort(c.fort, fix.lat, fix.lng);
  return checks.reduce((a, b) => (edge(b) < edge(a) ? b : a));
}
