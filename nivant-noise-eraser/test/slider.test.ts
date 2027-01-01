import assert from 'node:assert/strict';
import { test } from 'node:test';
import { snap, valueAt } from '../src/core/slider';

const range = { min: 0, max: 100, step: 1 };

test('snaps into range', () => {
  assert.equal(snap(-4, range), 0);
  assert.equal(snap(100.4, range), 100);
  assert.equal(snap(7, { min: 0, max: 12, step: 5 }), 5);
});

test('maps a position to a value', () => {
  assert.equal(valueAt(12, 224, 24, range), 0);
  assert.equal(valueAt(112, 224, 24, range), 50);
  assert.equal(valueAt(500, 224, 24, range), 100);
  assert.equal(valueAt(10, 0, 24, range), 0);
});
