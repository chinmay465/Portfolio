import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CHAIN_MS,
  clampTime,
  clock,
  fractionOf,
  hasLanded,
  tapped,
  TAP_MS,
  timeAt,
  timeLeft,
  trackName,
} from '../src/core/player';

test('clock', () => {
  assert.equal(clock(0), '0:00');
  assert.equal(clock(5_999), '0:05');
  assert.equal(clock(760_000), '12:40');
  assert.equal(clock(3_727_000), '1:02:07');
  assert.equal(clock(-1), '0:00');
  assert.equal(clock(NaN), '0:00');
});

test('seek bar maths', () => {
  assert.equal(timeAt(10, 220, 20, 100_000), 0);
  assert.equal(timeAt(110, 220, 20, 100_000), 50_000);
  assert.equal(timeAt(500, 220, 20, 100_000), 100_000);
  assert.equal(timeAt(-5, 220, 20, 100_000), 0);
  assert.equal(timeAt(50, 0, 20, 100_000), 0);
  assert.equal(fractionOf(25_000, 100_000), 0.25);
  assert.equal(fractionOf(5, 0), 0);
  assert.equal(clampTime(-10, 100), 0);
  assert.equal(clampTime(200, 100), 100);
  assert.equal(hasLanded(60_000, 61_500), true);
  assert.equal(hasLanded(60_000, 50_000), false);
});

test('taps add up into skips', () => {
  const first = tapped(null, 1, 1000, 30_000, 600_000);
  assert.equal(first.skips, 0);
  const second = tapped(first, 1, 1000 + TAP_MS, 30_000, 600_000);
  assert.deepEqual([second.skips, second.to], [1, 40_000]);
  // Later taps count from where the run began, whatever playback says meanwhile.
  const third = tapped(second, 1, second.at + CHAIN_MS, 39_000, 600_000);
  assert.deepEqual([third.skips, third.to], [2, 50_000]);
});

test('a slow or opposite tap starts over', () => {
  const first = tapped(null, -1, 0, 30_000, 600_000);
  assert.equal(tapped(first, -1, TAP_MS + 1, 30_000, 600_000).skips, 0);
  assert.equal(tapped(first, 1, 100, 30_000, 600_000).skips, 0);
  const skipped = tapped(first, -1, 100, 30_000, 600_000);
  assert.equal(tapped(skipped, -1, skipped.at + CHAIN_MS + 1, 20_000, 600_000).skips, 0);
});

test('skips stop at the ends', () => {
  let taps = tapped(null, -1, 0, 15_000, 600_000);
  for (let at = 100; at <= 500; at += 100) taps = tapped(taps, -1, at, 15_000, 600_000);
  assert.deepEqual([taps.skips, taps.to], [2, 0]);
  const end = tapped(tapped(null, 1, 0, 595_000, 600_000), 1, 100, 595_000, 600_000);
  assert.deepEqual([end.skips, end.to], [1, 600_000]);
});

test('names tracks', () => {
  const languages = { hi: 'Hindi', en: 'English' };
  const name = (label: string | null, language: string | null, index = 0) =>
    trackName({ index, label, language }, languages, (n) => `Track ${n}`);
  assert.equal(name('Commentary', 'en'), 'Commentary');
  assert.equal(name(null, 'hi'), 'Hindi');
  assert.equal(name(null, 'hin'), 'Hindi');
  assert.equal(name('  ', 'en-US'), 'English');
  assert.equal(name(null, 'fra'), 'fra');
  assert.equal(name(null, 'constructor'), 'constructor');
  assert.equal(name(null, null), 'Track 1');
  assert.equal(name(null, 'und', 2), 'Track 3');
});

test('time left', () => {
  assert.deepEqual(timeLeft(null), { kind: 'unknown' });
  assert.deepEqual(timeLeft(NaN), { kind: 'unknown' });
  assert.deepEqual(timeLeft(0), { kind: 'soon' });
  assert.deepEqual(timeLeft(59), { kind: 'soon' });
  assert.deepEqual(timeLeft(360), { kind: 'about', hours: 0, minutes: 6 });
  assert.deepEqual(timeLeft(3590), { kind: 'about', hours: 1, minutes: 0 });
  assert.deepEqual(timeLeft(4800), { kind: 'about', hours: 1, minutes: 20 });
});
