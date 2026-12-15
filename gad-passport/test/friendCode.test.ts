import assert from 'node:assert/strict';
import { test } from 'node:test';

import { decodePassport, encodePassport, MAX_NAME, passportLink } from '../src/core/friendCode';

const p = { name: 'चिन्मय', fortIds: ['Q1234', 'w99887766', 'n12', 'r5'], asOf: '2026-12-15' };

test('a passport survives a round trip', () => {
  const code = encodePassport(p);
  assert.match(code, /^GP1\./);
  const back = decodePassport(code)!;
  assert.equal(back.name, 'चिन्मय');
  assert.equal(back.asOf, '2026-12-15');
  assert.deepEqual([...back.fortIds].sort(), [...p.fortIds].sort());
});

test('a code is found inside a link or a forwarded message', () => {
  const code = encodePassport(p);
  assert.ok(decodePassport(passportLink(code)));
  assert.ok(decodePassport(`माझा गड पासपोर्ट 👉 ${passportLink(code)} बघ!`));
});

test('damaged or cut codes are refused', () => {
  const code = encodePassport(p);
  const swapped = code.replace('.q', '.w');
  assert.equal(decodePassport(swapped), null);
  assert.equal(decodePassport(code.slice(0, -2)), null);
  assert.equal(decodePassport('hello'), null);
});

test('duplicate ids collapse, empty passports work, long names are cut', () => {
  const empty = decodePassport(encodePassport({ name: 'A', fortIds: [], asOf: '2026-01-01' }))!;
  assert.deepEqual(empty.fortIds, []);
  const dup = decodePassport(encodePassport({ ...p, fortIds: ['Q1', 'Q1'] }))!;
  assert.deepEqual(dup.fortIds, ['Q1']);
  const long = decodePassport(encodePassport({ ...p, name: 'x'.repeat(80) }))!;
  assert.equal(long.name.length, MAX_NAME);
});
