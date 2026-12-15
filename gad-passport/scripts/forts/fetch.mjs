// Downloads the raw fort candidates for Gad Passport from open data and writes
// scripts/forts/candidates.json. Needs the network (Wikidata, Overpass, OpenTopoData),
// so it runs in GitHub Actions (.github/workflows/gad-forts.yml). No dependencies.
//
//   node scripts/forts/fetch.mjs [out.json]
//
// What it collects, per candidate:
//  - Wikidata: every item in Maharashtra's bounding box that is an instance of a
//    fortification (Q57821) or a subclass of it, with English/Marathi labels, classes,
//    elevation and Wikipedia titles. Wikidata is CC0.
//  - OpenStreetMap (Overpass): named historic=castle/fort/fortification objects inside
//    Maharashtra, with their tags and outline. OSM data is ODbL.
//  - The district each candidate falls in, from OSM's admin_level=5 boundaries.
//  - Ground height at the candidate's centre, at points inside its outline and at four
//    points 1.5 km away (SRTM 30 m through OpenTopoData), to find the highest point and
//    tell a hill fort from a land fort.
// Picking which candidates are real forts and merging the two sources is done offline
// by build.ts, so the filter can be tuned without hitting these services again.

import { writeFileSync } from 'node:fs';

const OUT = process.argv[2] ?? new URL('./candidates.json', import.meta.url).pathname;
const UA = 'gad-passport-dataset/1.0 (+https://github.com/chinmay465/Portfolio)';
const BBOX = { s: 15.6, w: 72.6, n: 22.1, e: 80.95 };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function post(url, body, type = 'application/x-www-form-urlencoded') {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'User-Agent': UA, 'Content-Type': type, Accept: 'application/json' },
      body,
    });
    const text = await res.text();
    if (res.ok) {
      try {
        return JSON.parse(text);
      } catch {
        console.warn(`POST ${url} -> ${res.status} but not JSON (attempt ${attempt}): ${text.slice(0, 300)}`);
        if (attempt < 4) await sleep(15_000 * attempt);
        continue;
      }
    }
    console.warn(`POST ${url} -> ${res.status} (attempt ${attempt}): ${text.slice(0, 300)}`);
    if (attempt < 4) await sleep(15_000 * attempt);
  }
  throw new Error(`POST ${url} failed`);
}

// ---------- Wikidata ----------

const SPARQL = `
SELECT ?item ?lat ?lon ?en ?mr ?ele ?osmRel ?enwiki ?mrwiki
       (GROUP_CONCAT(DISTINCT ?clsId; separator=" ") AS ?classes)
       (GROUP_CONCAT(DISTINCT ?clsLabel; separator="|") AS ?classLabels)
WHERE {
  SERVICE wikibase:box {
    ?item wdt:P625 ?coord .
    bd:serviceParam wikibase:cornerSouthWest "Point(${BBOX.w} ${BBOX.s})"^^geo:wktLiteral .
    bd:serviceParam wikibase:cornerNorthEast "Point(${BBOX.e} ${BBOX.n})"^^geo:wktLiteral .
  }
  ?item wdt:P31 ?cls .
  ?cls wdt:P279* wd:Q57821 .
  BIND(geof:latitude(?coord) AS ?lat)
  BIND(geof:longitude(?coord) AS ?lon)
  BIND(STRAFTER(STR(?cls), "entity/") AS ?clsId)
  OPTIONAL { ?cls rdfs:label ?clsLabel FILTER(LANG(?clsLabel) = "en") }
  OPTIONAL { ?item rdfs:label ?en FILTER(LANG(?en) = "en") }
  OPTIONAL { ?item rdfs:label ?mr FILTER(LANG(?mr) = "mr") }
  OPTIONAL { ?item wdt:P2044 ?ele }
  OPTIONAL { ?item wdt:P402 ?osmRel }
  OPTIONAL { ?enwikiUrl schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?enwiki }
  OPTIONAL { ?mrwikiUrl schema:about ?item; schema:isPartOf <https://mr.wikipedia.org/>; schema:name ?mrwiki }
}
GROUP BY ?item ?lat ?lon ?en ?mr ?ele ?osmRel ?enwiki ?mrwiki
`;

async function fetchWikidata() {
  const json = await post('https://query.wikidata.org/sparql', new URLSearchParams({ query: SPARQL, format: 'json' }));
  const byId = new Map();
  for (const b of json.results.bindings) {
    const id = b.item.value.split('/').pop();
    if (byId.has(id)) continue; // several coordinates or elevations: keep the first
    byId.set(id, {
      id,
      lat: Number(b.lat.value),
      lon: Number(b.lon.value),
      en: b.en?.value ?? null,
      mr: b.mr?.value ?? null,
      ele: b.ele ? Number(b.ele.value) : null,
      osmRel: b.osmRel?.value ?? null,
      enwiki: b.enwiki?.value ?? null,
      mrwiki: b.mrwiki?.value ?? null,
      classes: b.classes.value.split(' ').filter(Boolean),
      classLabels: b.classLabels.value.split('|').filter(Boolean),
    });
  }
  return [...byId.values()];
}

// ---------- Overpass ----------

const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

async function overpass(query) {
  let lastErr;
  for (const url of OVERPASS) {
    try {
      return await post(url, new URLSearchParams({ data: query }));
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

const FORTS_QL = `
[out:json][timeout:600];
area["ISO3166-2"="IN-MH"]["admin_level"="4"]->.mh;
(
  nwr["historic"~"^(castle|fort|fortification|citywalls)$"](area.mh);
  nwr["castle_type"](area.mh);
  nwr["ruins"~"^(castle|fort)$"](area.mh);
);
out body geom;
`;

const DISTRICTS_QL = `
[out:json][timeout:600];
area["ISO3166-2"="IN-MH"]["admin_level"="4"]->.mh;
rel["boundary"="administrative"]["admin_level"="5"](area.mh);
out body geom;
`;

/** Every coordinate of an Overpass element, flattened. */
function points(el) {
  if (el.type === 'node') return [[el.lat, el.lon]];
  if (el.type === 'way') return (el.geometry ?? []).map((p) => [p.lat, p.lon]);
  const out = [];
  for (const m of el.members ?? []) {
    if (m.type === 'node' && m.lat != null) out.push([m.lat, m.lon]);
    for (const p of m.geometry ?? []) out.push([p.lat, p.lon]);
  }
  return out;
}

/** Convex hull (Andrew's monotone chain) of [lat, lon] points, as an open ring. */
function hull(pts) {
  const p = [...new Map(pts.map((x) => [`${x[0].toFixed(6)},${x[1].toFixed(6)}`, x])).values()].sort(
    (a, b) => a[1] - b[1] || a[0] - b[0],
  );
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[1] - o[1]) * (b[0] - o[0]) - (a[0] - o[0]) * (b[1] - o[1]);
  const lower = [];
  for (const x of p) {
    while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), x) <= 0) lower.pop();
    lower.push(x);
  }
  const upper = [];
  for (const x of [...p].reverse()) {
    while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), x) <= 0) upper.pop();
    upper.push(x);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/** Joins a relation's outer ways into closed rings. */
function rings(rel, role) {
  const segs = (rel.members ?? [])
    .filter((m) => m.type === 'way' && (m.role || 'outer') === role && m.geometry?.length)
    .map((m) => m.geometry.map((p) => [p.lat, p.lon]));
  const key = (p) => `${p[0]},${p[1]}`;
  const out = [];
  while (segs.length) {
    let ring = segs.shift();
    let grew = true;
    while (key(ring[0]) !== key(ring.at(-1)) && grew) {
      grew = false;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const end = key(ring.at(-1));
        if (key(s[0]) === end) ring = ring.concat(s.slice(1));
        else if (key(s.at(-1)) === end) ring = ring.concat([...s].reverse().slice(1));
        else if (key(s.at(-1)) === key(ring[0])) ring = s.concat(ring.slice(1));
        else if (key(s[0]) === key(ring[0])) ring = [...s].reverse().concat(ring.slice(1));
        else continue;
        segs.splice(i, 1);
        grew = true;
        break;
      }
    }
    if (ring.length >= 4) out.push(ring);
  }
  return out;
}

function inRing(lat, lon, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [yi, xi] = ring[i];
    const [yj, xj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function districtOf(lat, lon, districts) {
  for (const d of districts) {
    if (d.outer.some((r) => inRing(lat, lon, r)) && !d.inner.some((r) => inRing(lat, lon, r))) return d.name;
  }
  return null;
}

const centroid = (ring) => [
  ring.reduce((s, p) => s + p[0], 0) / ring.length,
  ring.reduce((s, p) => s + p[1], 0) / ring.length,
];
const r6 = (x) => Math.round(x * 1e6) / 1e6;

// ---------- Elevation ----------

/** Ground height in metres for each [lat, lon], from SRTM 30 m. Null where unknown. */
async function heights(pts) {
  const out = new Array(pts.length).fill(null);
  for (let i = 0; i < pts.length; i += 100) {
    const batch = pts.slice(i, i + 100);
    const locations = batch.map(([a, b]) => `${a.toFixed(5)},${b.toFixed(5)}`).join('|');
    for (let attempt = 1; attempt <= 3; attempt++) {
      const res = await fetch(`https://api.opentopodata.org/v1/srtm30m?locations=${locations}`, {
        headers: { 'User-Agent': UA },
      });
      if (res.ok) {
        const json = await res.json();
        json.results.forEach((r, k) => (out[i + k] = r.elevation == null ? null : Math.round(r.elevation)));
        break;
      }
      console.warn(`opentopodata ${res.status} (attempt ${attempt}): ${(await res.text()).slice(0, 200)}`);
      await sleep(5000 * attempt);
    }
    await sleep(1100); // the public API allows one call a second
  }
  return out;
}

/** Points inside an outline (shrunk towards its centre) where we look for the summit. */
function samples(c, ring) {
  if (!ring || ring.length < 3) {
    // A point only: often placed at the gate or the middle of the fort, not the top.
    // Look 150 m and 300 m out in eight directions for higher ground.
    const out = [c];
    const kLat = 1 / 111_320;
    const kLon = 1 / (111_320 * Math.cos((c[0] * Math.PI) / 180));
    for (const m of [150, 300]) {
      for (let a = 0; a < 8; a++) {
        const t = (a * Math.PI) / 4;
        out.push([c[0] + Math.cos(t) * m * kLat, c[1] + Math.sin(t) * m * kLon]);
      }
    }
    return out;
  }
  const step = Math.max(1, Math.floor(ring.length / 8));
  const out = [c];
  for (let i = 0; i < ring.length; i += step) {
    for (const f of [0.35, 0.7]) out.push([c[0] + (ring[i][0] - c[0]) * f, c[1] + (ring[i][1] - c[1]) * f]);
  }
  return out;
}

/** Four points 1.5 km north, east, south and west, to compare the fort with its surroundings. */
function around([lat, lon]) {
  const dLat = 1.5 / 111.32;
  const dLon = 1.5 / (111.32 * Math.cos((lat * Math.PI) / 180));
  return [
    [lat + dLat, lon],
    [lat, lon + dLon],
    [lat - dLat, lon],
    [lat, lon - dLon],
  ];
}

// ---------- Main ----------

const t0 = Date.now();
const [wd, osmRaw, distRaw] = [
  await fetchWikidata(),
  await overpass(FORTS_QL),
  await (async () => {
    await sleep(5000);
    return overpass(DISTRICTS_QL);
  })(),
];
console.log(`wikidata items: ${wd.length}, osm elements: ${osmRaw.elements.length}, districts: ${distRaw.elements.length}`);

const districts = distRaw.elements.map((el) => ({
  name: { en: el.tags['name:en'] ?? el.tags.name, mr: el.tags['name:mr'] ?? null, osm: el.tags.name },
  outer: rings(el, 'outer'),
  inner: rings(el, 'inner'),
}));
for (const d of districts) if (!d.outer.length) console.warn(`district without closed outline: ${d.name.en}`);

const osm = osmRaw.elements.flatMap((el) => {
  const pts = points(el);
  if (!pts.length) {
    console.warn(`no geometry: ${el.type}/${el.id} ${el.tags?.name ?? ''}`);
    return [];
  }
  const ring = el.type === 'node' ? null : hull(pts);
  const c = el.type === 'node' ? [el.lat, el.lon] : centroid(ring?.length ? ring : pts);
  return [{
    id: `${el.type[0]}${el.id}`,
    lat: r6(c[0]),
    lon: r6(c[1]),
    tags: el.tags ?? {},
    outline: ring && ring.length >= 3 ? ring.map(([a, b]) => [r6(a), r6(b)]) : null,
  }];
});

const all = [
  ...osm.map((x) => ({ src: 'osm', x })),
  ...wd.map((x) => ({ src: 'wikidata', x })),
];
for (const { x } of all) {
  const d = districtOf(x.lat, x.lon, districts);
  x.district = d;
}

// Heights: the centre, points inside the outline, and four points around it.
const queries = [];
const plan = all.map(({ x }) => {
  const c = [x.lat, x.lon];
  const inside = samples(c, x.outline);
  const ring = around(c);
  const start = queries.length;
  queries.push(...inside, ...ring);
  return { start, inside, ring };
});
console.log(`height points: ${queries.length}`);
const h = await heights(queries);
all.forEach(({ x }, k) => {
  const { start, inside, ring } = plan[k];
  const hi = h.slice(start, start + inside.length);
  const ha = h.slice(start + inside.length, start + inside.length + ring.length).filter((v) => v != null);
  let best = 0;
  hi.forEach((v, i) => {
    if (v != null && (hi[best] == null || v > hi[best])) best = i;
  });
  x.dem = {
    centre: hi[0],
    top: hi[best],
    topAt: [r6(inside[best][0]), r6(inside[best][1])],
    around: ha.length ? Math.round(ha.reduce((s, v) => s + v, 0) / ha.length) : null,
  };
});

const out = {
  fetchedAt: new Date().toISOString(),
  sources: {
    osm: 'OpenStreetMap contributors, ODbL 1.0 (overpass-api.de)',
    wikidata: 'Wikidata, CC0 (query.wikidata.org)',
    dem: 'SRTM 30 m via OpenTopoData (api.opentopodata.org)',
  },
  districts: districts.map((d) => d.name),
  osm,
  wikidata: wd,
};
writeFileSync(OUT, JSON.stringify(out));
console.log(`wrote ${OUT} in ${Math.round((Date.now() - t0) / 1000)} s`);
