import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeBackup, encodeBackup, mergeBackup, type BackupData } from '../src/core/backup';

const stamp = (fortId: string, at: string) => ({ fortId, at, lat: 18.36, lng: 73.75, accuracy: 8 });
const DATA: BackupData = {
  name: 'चिन्मय',
  stamps: [stamp('q1', '2026-12-01T05:00:00Z'), stamp('q2', '2026-12-08T05:00:00Z')],
  friends: [{ name: 'Asha', fortIds: ['q1'], asOf: '2026-12-10', addedAt: '2026-12-10T10:00:00Z' }],
};

test('a backup code round-trips, Marathi name included', () => {
  const code = encodeBackup(DATA);
  assert.ok(code.startsWith('GPB1.'));
  assert.deepEqual(decodeBackup(code), DATA);
});

test('a pasted code with spaces, line breaks or text around it still reads', () => {
  const code = encodeBackup(DATA);
  const messy = `My backup:\n${code.slice(0, 30)} \n${code.slice(30)}`;
  assert.deepEqual(decodeBackup(messy), DATA);
});

test('text that is not a backup gives null', () => {
  assert.equal(decodeBackup('hello'), null);
  assert.equal(decodeBackup('GPB1.not-json'), null);
});

test('bad entries are dropped', () => {
  const code = encodeBackup({ name: 'x', stamps: [{ fortId: 'q1' } as never, stamp('q2', 'bad date')], friends: [] });
  assert.deepEqual(decodeBackup(code)?.stamps, []);
});

test('restoring merges without losing anything', () => {
  const cur: BackupData = {
    name: '',
    stamps: [stamp('q2', '2026-12-05T05:00:00Z'), stamp('q3', '2026-12-09T05:00:00Z')],
    friends: [{ name: 'asha', fortIds: [], asOf: '2026-12-01', addedAt: '2026-12-01T10:00:00Z' }],
  };
  const known = (id: string) => id !== 'gone';
  const out = mergeBackup(cur, { ...DATA, stamps: [...DATA.stamps, stamp('gone', '2026-12-01T05:00:00Z')] }, known);
  assert.equal(out.name, 'चिन्मय');
  const byId = Object.fromEntries(out.stamps.map((s) => [s.fortId, s.at]));
  assert.deepEqual(byId, {
    q1: '2026-12-01T05:00:00Z',
    q2: '2026-12-05T05:00:00Z',
    q3: '2026-12-09T05:00:00Z',
  });
  assert.equal(out.friends.length, 1);
  assert.equal(out.friends[0].asOf, '2026-12-10');
});
