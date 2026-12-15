// Turns the raw candidates from fetch.mjs into the app's fort list: drops palaces, gates
// and unnamed bits, merges OpenStreetMap and Wikidata records of the same fort, picks the
// point to aim the stamp at and sorts each fort into a district and a type.

import { distance } from '../../src/core/geo';
import type { District, Fort, FortData, FortType, LatLng } from '../../src/core/types';

export interface Dem {
  centre: number | null;
  top: number | null;
  topAt: LatLng;
  around: number | null;
}

export interface DistrictName {
  en: string;
  mr: string | null;
  osm: string;
}

export interface OsmCandidate {
  id: string;
  lat: number;
  lon: number;
  tags: Record<string, string>;
  outline: LatLng[] | null;
  district: DistrictName | null;
  dem: Dem;
}

export interface WikidataCandidate {
  id: string;
  lat: number;
  lon: number;
  en: string | null;
  mr: string | null;
  ele: number | null;
  osmRel: string | null;
  enwiki: string | null;
  mrwiki: string | null;
  classes: string[];
  classLabels: string[];
  district: DistrictName | null;
  dem: Dem;
}

export interface Candidates {
  fetchedAt: string;
  districts: DistrictName[];
  osm: OsmCandidate[];
  wikidata: WikidataCandidate[];
}

/** Stamp radius (metres) around a fort known only as a point. */
export const POINT_RADIUS = 250;
/** Wider radius for forts whose only location is Wikidata's, which can be off. */
export const APPROX_RADIUS = 400;

/** How far off the coast (from a fort inside Maharashtra) a sea fort outside every district may be. */
export const SEA_FORT_REACH = 12_000;

const DEVANAGARI = /[ऀ-ॿ]/;

/** Names that are part of a fort or not a fort: gates, walls, palaces, wadas, houses. */
const NOT_A_FORT =
  /\b(palace|mahal|wada|rajwada|gate|darwaza|house|bastion|buruj|burj|wall|walls|tower|church|temple|mandir|museum|cannon|samadhi|bungalow)\b|वाडा|महाल|दरवाजा|बुरूज|बुरुज|मंदिर|राजवाडा/i;

const FORT_CLASSES = new Set(['fort', 'fortress', 'hillfort', 'sea fort', 'citadel', 'castle', 'fortified town']);

export function isLatin(s: string): boolean {
  return !DEVANAGARI.test(s);
}

/** Lowercase letters only, with "fort"/"killa" dropped and garh/gadh spelt gad, for matching names. */
export function normName(s: string): string {
  const latin = s
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\b(fort|forts|killa|kila|qila|qilla|fortress|castle|of|the)\b/g, ' ')
    .replace(/(garh|gadh)\b/g, 'gad')
    .replace(/[^a-zऀ-ॿ]/g, '')
    .replace(/(किल्ला|किल्ले|दुर्ग$)/g, '');
  return latin.replace(/a$/, '');
}

function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** 2: same name once normalised, 1: a spelling or two apart, 0: different. */
export function nameMatch(a: string | null | undefined, b: string | null | undefined): 0 | 1 | 2 {
  if (!a || !b) return 0;
  const x = normName(a);
  const y = normName(b);
  if (!x || !y) return 0;
  if (x === y) return 2;
  if (Math.min(x.length, y.length) >= 6 && editDistance(x, y) <= 2) return 1;
  return 0;
}

export function sameName(a: string | null | undefined, b: string | null | undefined): boolean {
  return nameMatch(a, b) > 0;
}

/** Wikidata coordinates are sometimes a village or a district away, so an exact name match may be that far. */
export const EXACT_NAME_REACH = 20_000;
export const FUZZY_NAME_REACH = 3_000;

/** Whether two records a given distance apart are the same fort, by their English and Marathi names. */
function sameFort(m: number, en1: string | null, mr1: string | null, en2: string | null, mr2: string | null): boolean {
  const best = Math.max(nameMatch(en1, en2), nameMatch(mr1, mr2));
  return (best === 2 && m < EXACT_NAME_REACH) || (best === 1 && m < FUZZY_NAME_REACH);
}

/** Capitalises each word of an all-lowercase name; leaves names that already have capitals. */
function titleCase(s: string): string {
  if (s !== s.toLowerCase()) return s;
  return s.replace(/(^|[\s-])(\p{Ll})/gu, (_, sep: string, c: string) => sep + c.toUpperCase());
}

/** "sinhagad fort" -> "Sinhagad", "Fort Vaghera" -> "Vaghera Fort", "शिवनेरी किल्ला" stays unless it ends in गड. */
export function displayEn(s: string): string {
  let x = titleCase(s.trim().replace(/\s+/g, ' '));
  x = x.replace(/^Fort (.+)$/, '$1 Fort');
  if (/(gad|garh|durg|durga|giri|kot)\s+(Fort|Killa|Kila)$/i.test(x)) x = x.replace(/\s+(Fort|Killa|Kila)$/i, '');
  return x;
}

export function displayMr(s: string): string {
  const x = s.trim().replace(/\s+/g, ' ');
  return /(गड|दुर्ग|कोट)\s+किल्ला$/.test(x) ? x.replace(/\s+किल्ला$/, '') : x;
}

function osmNames(c: OsmCandidate): { en: string | null; mr: string | null } {
  const t = c.tags;
  const en = t['name:en'] ?? (t.name && isLatin(t.name) ? t.name : null);
  const mr = t['name:mr'] ?? (t.name && !isLatin(t.name) ? t.name : null);
  return { en, mr };
}

function osmIsFort(c: OsmCandidate): boolean {
  const t = c.tags;
  if (['palace', 'manor', 'stately'].includes(t.castle_type)) return false;
  const names = [t.name, t['name:en'], t['name:mr']].filter(Boolean).join(' ');
  if (NOT_A_FORT.test(names)) return false;
  if (t.historic === 'citywalls' || t.historic === 'ruins' || t.historic === 'fortification')
    return /fort|killa|kila|qila|gad|durg|किल्ला|गड|दुर्ग/i.test(names);
  return true;
}

function wikidataIsFort(c: WikidataCandidate): boolean {
  if (!c.classLabels.some((l) => FORT_CLASSES.has(l))) return false;
  return !NOT_A_FORT.test([c.en, c.mr].filter(Boolean).join(' '));
}

export function districtId(d: DistrictName): string {
  return d.osm
    .replace(/ District$/i, '')
    .toLowerCase()
    .replace(/[^a-z]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function toDistrict(d: DistrictName): District {
  return {
    id: districtId(d),
    en: d.en.replace(/ District$/i, ''),
    mr: (d.mr ?? d.en).replace(/\s*जिल्हा$/, ''),
  };
}

export function fortType(dem: Dem, classes: string[]): FortType {
  if (classes.includes('sea fort')) return 'sea';
  if (dem.top != null && dem.around != null) {
    if (dem.top <= 30 && dem.around <= 20) return 'sea';
    if (dem.top - dem.around >= 50) return 'hill';
  }
  if (classes.includes('hillfort')) return 'hill';
  return 'land';
}

function round6(x: number): number {
  return Math.round(x * 1e6) / 1e6;
}

/** Where to aim the stamp: the highest point found, when it stands clearly above the centre. */
function aim(lat: number, lon: number, dem: Dem): LatLng {
  if (dem.top != null && dem.centre != null && dem.top - dem.centre >= 20) return dem.topAt;
  return [lat, lon];
}

interface Draft {
  osm?: OsmCandidate;
  wd?: WikidataCandidate;
}

function lat(d: Draft) {
  return (d.osm ?? d.wd)!.lat;
}
function lon(d: Draft) {
  return (d.osm ?? d.wd)!.lon;
}

function draftNames(d: Draft): { en: string | null; mr: string | null } {
  const on = d.osm ? osmNames(d.osm) : { en: null, mr: null };
  return { en: d.wd?.en ?? on.en, mr: d.wd?.mr ?? on.mr };
}

/** Ids dropped by hand after review: villages or peaks tagged as forts. */
// Q24906364: Kenjalgad with a point off the Raigad coast; the fort is in Satara and OSM has it.
export const EXCLUDE = new Set<string>(["Q24906364"]);

export function merge(c: Candidates): FortData {
  const osm = c.osm.filter((x) => !EXCLUDE.has(x.id) && osmIsFort(x));
  const wd = c.wikidata.filter((x) => !EXCLUDE.has(x.id) && wikidataIsFort(x));

  // 1. Duplicate OSM objects for one fort (a node and an outline, or two nodes): keep the
  // one with an outline, else the one linked to Wikidata.
  const score = (x: OsmCandidate) => (x.outline ? 2 : 0) + (x.tags.wikidata ? 1 : 0);
  const keptOsm: OsmCandidate[] = [];
  for (const x of [...osm].sort((a, b) => score(b) - score(a))) {
    const n = osmNames(x);
    const dup = keptOsm.find((k) => {
      const kn = osmNames(k);
      const m = distance(x.lat, x.lon, k.lat, k.lon);
      return (x.tags.wikidata && x.tags.wikidata === k.tags.wikidata) || sameFort(m, n.en, n.mr, kn.en, kn.mr);
    });
    if (!dup) keptOsm.push(x);
  }

  // 2. Pair each OSM fort with its Wikidata item: by the OSM wikidata tag, then by name within 3 km.
  const drafts: Draft[] = keptOsm.map((o) => ({ osm: o }));
  const used = new Set<string>();
  const byId = new Map(wd.map((w) => [w.id, w]));
  for (const d of drafts) {
    const w = d.osm!.tags.wikidata ? byId.get(d.osm!.tags.wikidata) : undefined;
    if (w && !used.has(w.id)) {
      d.wd = w;
      used.add(w.id);
    }
  }
  for (const d of drafts) {
    if (d.wd) continue;
    const n = osmNames(d.osm!);
    let best: WikidataCandidate | undefined;
    let bestM = Infinity;
    for (const w of wd) {
      if (used.has(w.id)) continue;
      const m = distance(d.osm!.lat, d.osm!.lon, w.lat, w.lon);
      if (m >= bestM) continue;
      const named = n.en || n.mr;
      if (sameFort(m, n.en, n.mr, w.en, w.mr) || (!named && m < 500)) {
        best = w;
        bestM = m;
      }
    }
    if (best) {
      d.wd = best;
      used.add(best.id);
    }
  }
  // Wikidata items with no OSM object, unless they repeat one already kept.
  for (const w of wd) {
    if (used.has(w.id)) continue;
    const dup = drafts.some((d) => {
      const n = draftNames(d);
      return sameFort(distance(lat(d), lon(d), w.lat, w.lon), n.en, n.mr, w.en, w.mr);
    });
    if (!dup) drafts.push({ wd: w });
    used.add(w.id);
  }

  // 3. Build the records.
  const districts = new Map<string, District>();
  for (const d of c.districts) districts.set(districtId(d), toDistrict(d));

  const forts: Fort[] = [];
  for (const d of drafts) {
    const o = d.osm;
    const w = d.wd;
    const on = o ? osmNames(o) : { en: null, mr: null };
    const enRaw = w?.en && isLatin(w.en) ? w.en : (on.en ?? w?.en ?? on.mr);
    const mrRaw = on.mr ?? w?.mr ?? null;
    if (!enRaw) continue; // no name anywhere
    const base = o ?? w!;
    const dem = base.dem;
    const zone = o?.outline && o.outline.length >= 3 ? o.outline : null;
    let [aLat, aLon] = aim(base.lat, base.lon, dem);
    let radius = o ? POINT_RADIUS : APPROX_RADIUS;
    if (!zone && (aLat !== base.lat || aLon !== base.lon)) {
      // No outline, and the highest height sample is off the mapped point. SRTM is coarse on
      // narrow pinnacles (Harihar), so trust neither alone: centre between the two, and widen
      // the circle so it still reaches as far past each as the plain radius would.
      const half = distance(base.lat, base.lon, aLat, aLon) / 2;
      aLat = round6((base.lat + aLat) / 2);
      aLon = round6((base.lon + aLon) / 2);
      radius = Math.round(radius + half);
    }
    const dist = base.district ?? w?.district ?? null;
    forts.push({
      id: w?.id ?? o!.id,
      en: displayEn(enRaw),
      mr: mrRaw ? displayMr(mrRaw) : null,
      district: dist ? districtId(dist) : '',
      lat: aLat,
      lng: aLon,
      top: dem.top,
      type: fortType(dem, w?.classLabels ?? []),
      zone,
      radius,
      approx: !o,
      ...(w?.enwiki || w?.mrwiki
        ? { wiki: { ...(w.enwiki ? { en: w.enwiki } : {}), ...(w.mrwiki ? { mr: w.mrwiki } : {}) } }
        : {}),
    });
  }

  // 4. Forts outside every district outline. Wikidata's search box also reaches Goa,
  // Karnataka, Telangana, Gujarat and Madhya Pradesh, so drop those, except sea forts just
  // off Maharashtra's coast (Khanderi, Janjira…), which take the nearest fort's district.
  const inside = forts.filter((f) => f.district);
  for (const f of forts) {
    if (f.district || f.type !== 'sea') continue;
    let best: Fort | undefined;
    let bestM = SEA_FORT_REACH;
    for (const x of inside) {
      const m = distance(f.lat, f.lng, x.lat, x.lng);
      if (m < bestM) {
        best = x;
        bestM = m;
      }
    }
    if (best) f.district = best.district;
  }

  const used2 = new Set(forts.map((f) => f.district));
  return {
    version: c.fetchedAt.slice(0, 10),
    districts: [...districts.values()].filter((d) => used2.has(d.id)).sort((a, b) => a.en.localeCompare(b.en)),
    forts: forts.filter((f) => f.district).sort((a, b) => a.id.localeCompare(b.id)),
  };
}
