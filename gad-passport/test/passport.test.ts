import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addStamp, byDistrict, countByType, leaderboard, rankFor, upsertFriend } from '../src/core/passport';
import type { District, Fort } from '../src/core/types';
import data from '../src/data/forts.json';

const DATA = data as unknown as { districts: District[]; forts: Fort[] };

test('ranks step up with the count', () => {
  assert.equal(rankFor(0).rank.en, 'New Mavla');
  assert.equal(rankFor(1).rank.en, 'Mavla');
  assert.equal(rankFor(7).rank.en, 'Shiledar');
  assert.equal(rankFor(7).toNext, 3);
  assert.equal(rankFor(150).next, null);
});

test('a fort is stamped once', () => {
  const s = { fortId: 'Q1', at: '2026-12-15T06:00:00Z', lat: 0, lng: 0, accuracy: 5 };
  const one = addStamp([], s);
  assert.equal(addStamp(one, { ...s, at: '2026-12-16T06:00:00Z' }), one);
});

test('leaderboard orders by count and counts shared forts', () => {
  const rows = leaderboard('Me', new Set(['a', 'b']), [
    { name: 'Asha', fortIds: ['a', 'b', 'c'], asOf: '2026-12-01', addedAt: '' },
    { name: 'Ravi', fortIds: ['b', 'z'], asOf: '2026-12-01', addedAt: '' },
  ]);
  assert.deepEqual(
    rows.map((r) => [r.name, r.count, r.shared]),
    [
      ['Asha', 3, 2],
      ['Me', 2, 2],
      ['Ravi', 2, 1],
    ],
  );
});

test('a newer code from the same friend replaces the old one', () => {
  const f = upsertFriend([{ name: 'Asha', fortIds: ['a'], asOf: '2026-11-01', addedAt: '' }], {
    name: ' asha ',
    fortIds: ['a', 'b'],
    asOf: '2026-12-01',
    addedAt: '',
  });
  assert.equal(f.length, 1);
  assert.equal(f[0].fortIds.length, 2);
});

test('bundled data is sound', () => {
  const ids = new Set<string>();
  const districts = new Set(DATA.districts.map((d) => d.id));
  assert.ok(DATA.forts.length > 300, `only ${DATA.forts.length} forts`);
  for (const f of DATA.forts) {
    assert.ok(!ids.has(f.id), `duplicate id ${f.id}`);
    ids.add(f.id);
    assert.ok(districts.has(f.district), `${f.id} has unknown district ${f.district}`);
    // Inside a box around Maharashtra.
    assert.ok(f.lat > 15.5 && f.lat < 22.2 && f.lng > 72.5 && f.lng < 81, `${f.id} is outside Maharashtra`);
    assert.ok(f.zone || f.radius > 0, `${f.id} has no stamp area`);
    assert.ok(f.en.trim(), `${f.id} has no name`);
  }
  // Well-known forts are present.
  for (const name of ['Sinhagad', 'Raigad', 'Rajgad', 'Torna', 'Pratapgad', 'Sindhudurg', 'Shivneri', 'Lohagad']) {
    assert.ok(
      DATA.forts.some((f) => f.en.toLowerCase().includes(name.toLowerCase())),
      `${name} missing`,
    );
  }
  const counts = countByType(DATA.forts, new Set(DATA.forts.map((f) => f.id)));
  assert.ok(counts.hill > 100 && counts.sea > 10 && counts.land > 10, JSON.stringify(counts));
  assert.equal(byDistrict(DATA.districts, DATA.forts, new Set(), 'en').length, new Set(DATA.forts.map((f) => f.district)).size);
});
