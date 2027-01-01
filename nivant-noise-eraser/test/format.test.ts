import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatBytes, formatDuration } from '../src/core/format';

test('bytes', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(999), '999 B');
  assert.equal(formatBytes(1000), '1 KB');
  assert.equal(formatBytes(1_400_000_000), '1.4 GB');
  assert.equal(formatBytes(999_900), '1 MB');
  assert.equal(formatBytes(250_000_000), '250 MB');
  assert.equal(formatBytes(-1), '');
});

test('durations', () => {
  assert.equal(formatDuration(0), '0s');
  assert.equal(formatDuration(45_000), '45s');
  assert.equal(formatDuration(245_000), '4m 5s');
  assert.equal(formatDuration(6_720_000), '1h 52m');
  assert.equal(formatDuration(NaN), '');
});
