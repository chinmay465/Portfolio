import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GPS_WAIT, gpsDone } from '../src/core/gpsWait';

test('gpsDone keeps waiting with no reading, for up to three minutes', () => {
  assert.equal(gpsDone(null, 0), false);
  assert.equal(gpsDone(null, 90_000), false);
  assert.equal(gpsDone(null, GPS_WAIT.maxMs), true);
});

test('gpsDone stops at once on a very good reading', () => {
  assert.equal(gpsDone(8, 1_000), true);
});

test('gpsDone waits a little for a better reading before taking a 50 m one', () => {
  assert.equal(gpsDone(45, 5_000), false);
  assert.equal(gpsDone(45, GPS_WAIT.settleMs), true);
});

test('gpsDone keeps waiting while accuracy is too poor to stamp', () => {
  assert.equal(gpsDone(300, 60_000), false);
  assert.equal(gpsDone(300, GPS_WAIT.maxMs), true);
});
