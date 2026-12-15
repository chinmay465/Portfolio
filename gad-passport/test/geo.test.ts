import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bestCheck, checkStamp, distance, distanceFromFort, formatDistance, inPolygon, RULES } from '../src/core/geo';
import type { Fix, Fort } from '../src/core/types';

const NOW = Date.UTC(2026, 11, 15, 6, 0, 0);

// A square outline about 220 m on a side, like a small hill fort.
const walled: Fort = {
  id: 'w1',
  en: 'Square Fort',
  mr: null,
  district: 'pune',
  lat: 18.3663,
  lng: 73.7559,
  top: 1310,
  type: 'hill',
  zone: [
    [18.3653, 73.7549],
    [18.3653, 73.7569],
    [18.3673, 73.7569],
    [18.3673, 73.7549],
  ],
  radius: 0,
  approx: false,
};

const pointOnly: Fort = { ...walled, id: 'Q1', en: 'Point Fort', zone: null, radius: 250, lat: 18.5, lng: 73.9 };

function fix(lat: number, lng: number, extra: Partial<Fix> = {}): Fix {
  return { lat, lng, accuracy: 12, at: NOW - 5_000, ...extra };
}

test('distance matches a known baseline', () => {
  // One degree of latitude is about 111.2 km.
  assert.ok(Math.abs(distance(18, 73, 19, 73) - 111_195) < 100);
});

test('inPolygon and distance to an outline', () => {
  assert.equal(inPolygon(18.3663, 73.7559, walled.zone!), true);
  assert.equal(inPolygon(18.37, 73.7559, walled.zone!), false);
  assert.equal(distanceFromFort(walled, 18.3663, 73.7559), 0);
  // 0.001 deg north of the north wall is about 111 m.
  const d = distanceFromFort(walled, 18.3683, 73.7559);
  assert.ok(d > 100 && d < 120, String(d));
});

test('stamp inside an outline, and in the margin just outside it', () => {
  assert.deepEqual(checkStamp(walled, fix(18.3663, 73.7559), NOW), { ok: true, fort: walled });
  // ~44 m outside the north wall is within the 60 m margin.
  assert.equal(checkStamp(walled, fix(18.3677, 73.7559), NOW).ok, true);
  const far = checkStamp(walled, fix(18.3693, 73.7559), NOW);
  assert.equal(far.ok, false);
  assert.equal(!far.ok && far.reason, 'far');
});

test('point-only forts use their radius', () => {
  assert.equal(checkStamp(pointOnly, fix(18.5015, 73.9), NOW).ok, true); // ~167 m
  assert.equal(checkStamp(pointOnly, fix(18.504, 73.9), NOW).ok, false); // ~445 m
});

test('poor accuracy, old readings and mock locations never stamp', () => {
  const inside = [18.3663, 73.7559] as const;
  const bad = checkStamp(walled, fix(...inside, { accuracy: RULES.maxAccuracy + 1 }), NOW);
  assert.equal(!bad.ok && bad.reason, 'accuracy');
  const unknown = checkStamp(walled, fix(...inside, { accuracy: null }), NOW);
  assert.equal(!unknown.ok && unknown.reason, 'accuracy');
  const old = checkStamp(walled, fix(...inside, { at: NOW - RULES.maxAgeMs - 1 }), NOW);
  assert.equal(!old.ok && old.reason, 'stale');
  const mock = checkStamp(walled, fix(...inside, { mocked: true }), NOW);
  assert.equal(!mock.ok && mock.reason, 'mocked');
});

test('bestCheck picks the fort you are on, else the nearest stamp area', () => {
  const forts = [pointOnly, walled];
  const on = bestCheck(forts, fix(18.3663, 73.7559), NOW);
  assert.equal(on?.ok && on.fort.id, 'w1');
  const between = bestCheck(forts, fix(18.4, 73.8), NOW);
  assert.equal(between?.ok, false);
  assert.equal(between?.fort.id, 'w1');
  assert.equal(bestCheck([], fix(0, 0), NOW), null);
});

test('formatDistance', () => {
  assert.equal(formatDistance(344), '340 m');
  assert.equal(formatDistance(12_440), '12.4 km');
  assert.equal(formatDistance(250_000), '250 km');
});
