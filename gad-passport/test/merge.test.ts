import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  type Candidates,
  type Dem,
  displayEn,
  fortType,
  merge,
  nameMatch,
  type OsmCandidate,
  type WikidataCandidate,
} from '../scripts/forts/merge';

const pune = { en: 'Pune District', mr: 'पुणे जिल्हा', osm: 'Pune District' };
const hillDem: Dem = { centre: 1290, top: 1312, topAt: [18.3665, 73.7556], around: 700 };

function osm(id: string, tags: Record<string, string>, lat = 18.366, lon = 73.755, extra: Partial<OsmCandidate> = {}): OsmCandidate {
  return { id, lat, lon, tags: { historic: 'castle', ...tags }, outline: null, district: pune, dem: hillDem, ...extra };
}

function wd(id: string, en: string, mr: string | null, lat = 18.366, lon = 73.755, extra: Partial<WikidataCandidate> = {}): WikidataCandidate {
  return {
    id,
    lat,
    lon,
    en,
    mr,
    ele: null,
    osmRel: null,
    enwiki: en,
    mrwiki: mr,
    classes: ['Q1785071'],
    classLabels: ['fort'],
    district: pune,
    dem: hillDem,
    ...extra,
  };
}

function run(c: Partial<Candidates>) {
  return merge({ fetchedAt: '2026-12-15T00:00:00Z', districts: [pune], osm: [], wikidata: [], ...c });
}

test('names: exact, one typo apart, different', () => {
  assert.equal(nameMatch('Sinhagad Fort', 'sinhagad'), 2);
  assert.equal(nameMatch('Sinhagad', 'Sinhgad'), 1);
  assert.equal(nameMatch('Rajgad', 'Torna'), 0);
  assert.equal(displayEn('sinhagad fort'), 'Sinhagad');
  assert.equal(displayEn('Fort Vaghera'), 'Vaghera Fort');
  assert.equal(displayEn('Khāndeṛi Island'), 'Khāndeṛi Island');
});

test('fort type from heights', () => {
  assert.equal(fortType(hillDem, []), 'hill');
  assert.equal(fortType({ centre: 5, top: 8, topAt: [0, 0], around: 2 }, []), 'sea');
  assert.equal(fortType({ centre: 560, top: 565, topAt: [0, 0], around: 550 }, []), 'land');
});

test('OSM and Wikidata records of one fort become one, aimed at the top', () => {
  const out = run({
    osm: [
      osm('w1', { name: 'Sinhagad Fort', wikidata: 'Q7' }, 18.366, 73.755, {
        outline: [
          [18.364, 73.753],
          [18.364, 73.758],
          [18.368, 73.758],
          [18.368, 73.753],
        ],
      }),
    ],
    wikidata: [wd('Q7', 'Sinhagad', 'सिंहगड')],
  });
  assert.equal(out.forts.length, 1);
  const f = out.forts[0];
  assert.equal(f.id, 'Q7');
  assert.equal(f.mr, 'सिंहगड');
  assert.equal(f.district, 'pune');
  assert.equal(f.type, 'hill');
  assert.deepEqual([f.lat, f.lng], [18.3665, 73.7556]);
  assert.equal(f.approx, false);
  assert.ok(f.zone);
});

test('without an outline the stamp circle covers both the mapped point and the found top', () => {
  const top: Dem = { centre: 900, top: 950, topAt: [18.3687, 73.755], around: 780 }; // 300 m north
  const f = run({ osm: [osm('n4', { name: 'Harihar' }, 18.366, 73.755, { dem: top })] }).forts[0];
  assert.equal(f.zone, null);
  assert.ok(Math.abs(f.lat - 18.36735) < 1e-5, String(f.lat));
  assert.ok(f.radius > 390 && f.radius < 410, String(f.radius));
});

test('a Wikidata point a few km off with the same name is still one fort', () => {
  const out = run({
    osm: [osm('n5', { name: 'Dhodap fort' })],
    wikidata: [wd('Q9', 'Dhodap Fort', 'धोडप', 18.466, 73.755)], // ~11 km north
  });
  assert.equal(out.forts.length, 1);
  assert.equal(out.forts[0].mr, 'धोडप');
});

test('palaces and gates are dropped, Wikidata-only forts are marked approximate', () => {
  const out = run({
    osm: [osm('w2', { name: 'Shaniwar Wada' }), osm('n3', { name: 'Delhi Darwaza', historic: 'fortification' })],
    wikidata: [wd('Q8', 'Torna', 'तोरणा', 18.276, 73.622)],
  });
  assert.deepEqual(
    out.forts.map((f) => [f.id, f.approx]),
    [['Q8', true]],
  );
});

test('forts outside every district are dropped unless a sea fort near the coast', () => {
  const out = run({
    osm: [osm('w10', { name: 'Coast Fort' }, 18.0, 73.0, { dem: { centre: 40, top: 45, topAt: [18.0, 73.0], around: 30 } })],
    wikidata: [
      wd('Q20', 'Far Fort', null, 17.0, 78.0, { district: null }),
      wd('Q21', 'Island Fort', null, 18.0, 72.95, {
        district: null,
        classLabels: ['sea fort'],
        classes: ['sea fort'],
        dem: { centre: 2, top: 4, topAt: [18.0, 72.95], around: 0 },
      }),
    ],
  });
  assert.deepEqual(out.forts.map((f) => f.id).sort(), ['Q21', 'w10']);
  assert.equal(out.forts.find((f) => f.id === 'Q21')?.district, 'pune');
});
