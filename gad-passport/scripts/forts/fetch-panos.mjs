// Second, wider search for free 360° photos of each fort on Wikimedia Commons, after
// fetch-info.mjs found none by location alone. For every fort in src/data/forts.json it looks
// in three places:
//   1. Commons files near the fort (as fetch-info.mjs does, wider radius),
//   2. a full-text Commons search for the fort's English and Marathi names,
//   3. the fort's own Commons category (found by name), one level deep.
// A file counts as a 360° photo only when it is a 2:1 equirectangular image at least 3000 px
// wide AND Commons marks it as one (the Pano360 template, a 360°/equirectangular/spherical
// category, or "360"/"equirectangular" in its description). A file found by name must also be
// within 3 km of the fort when it has a location. Everything that is 2:1 but not marked is
// logged as "maybe" for a person to look at, never added.
// Needs the network, so it runs in GitHub Actions (job "panos" in gad-forts.yml), and writes
// scripts/forts/panos-raw.json, which `npm run forts:info` merges with info-raw.json.
//
//   node scripts/forts/fetch-panos.mjs [out.json]

import { readFileSync, writeFileSync } from 'node:fs';

const OUT = process.argv[2] ?? new URL('./panos-raw.json', import.meta.url).pathname;
const UA = 'gad-passport-dataset/1.0 (+https://github.com/chinmay465/Portfolio)';
const ONLY = (process.env.ONLY ?? '').split(',').filter(Boolean);
const forts = JSON.parse(readFileSync(new URL('../../src/data/forts.json', import.meta.url), 'utf8')).forts.filter(
  (f) => !ONLY.length || ONLY.includes(f.id),
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(params) {
  const url = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', maxlag: '5', ...params });
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
      const text = await res.text();
      if (res.ok) {
        if (text.trimStart().startsWith('<')) {
          const title = text.match(/<title>([^<]*)/i)?.[1] ?? '';
          throw new Error(`HTML instead of JSON: ${title} ${text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300)}`);
        }
        const j = JSON.parse(text);
        if (j.error?.code === 'maxlag') throw new Error('maxlag');
        if (j.error) throw new Error(JSON.stringify(j.error).slice(0, 200));
        return j;
      }
      console.warn(`commons ${res.status} (attempt ${attempt}): ${text.slice(0, 200)}`);
    } catch (e) {
      console.warn(`commons ${e.message} (attempt ${attempt})`);
    }
    await sleep(3000 * attempt);
  }
  throw new Error(`commons failed: ${url}`);
}

// First pass: only size and place, which is cheap for hundreds of files.
const LIGHT = { prop: 'imageinfo|coordinates', iiprop: 'size|mime', colimit: 'max' };
// Second pass, only for 2:1 files: what Commons says the file is, and its credits.
const FILE_PROPS = {
  prop: 'imageinfo|categories|coordinates|templates',
  iiprop: 'url|size|mime|extmetadata',
  iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|ImageDescription',
  cllimit: 'max',
  colimit: 'max',
  tltemplates: 'Template:Pano360|Template:Panorama 360|Template:360 panorama',
  tllimit: 'max',
};

const PANO_TAG = /360|equirectangular|spherical panoram|photosphere|photo sphere/i;
const strip = (html) => (html ?? '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const R = 6371000;
const dist = (a, b, c, d) => {
  const x = ((c - a) * Math.PI) / 180, y = ((d - b) * Math.PI) / 180;
  const h = Math.sin(x / 2) ** 2 + Math.cos((a * Math.PI) / 180) * Math.cos((c * Math.PI) / 180) * Math.sin(y / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

const key = (x) => (x ?? '').toLowerCase().replace(/\b(fort|killa|qila|durg)\b|किल्ला|दुर्ग|\(.*?\)/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
function namesFort(p, fort) {
  const text = key([p.title, ...(p.categories ?? []).map((c) => c.title)].join(' '));
  return [fort.en, fort.mr].some((n) => key(n).length >= 4 && text.includes(key(n)));
}

function judge(p) {
  const ii = p.imageinfo?.[0];
  if (!ii || !/^image\/(jpeg|png)$/.test(ii.mime)) return null;
  const ratio = ii.width / ii.height;
  if (!(ratio > 1.97 && ratio < 2.03 && ii.width >= 3000)) return null;
  const m = ii.extmetadata ?? {};
  const cats = (p.categories ?? []).map((c) => c.title);
  const desc = strip(m.ImageDescription?.value);
  const tagged =
    (p.templates ?? []).length > 0 ||
    cats.some((c) => PANO_TAG.test(c)) ||
    /\b360\s*°?|equirectangular|spherical/i.test(desc) ||
    // The uploader's own file name says it is a full-circle view ("360° view of …", "365 degree view").
    /\b36[05]\s*(°|deg)/i.test(p.title);
  return {
    tagged,
    item: {
      file: p.title.replace(/^File:/, ''),
      width: ii.width,
      height: ii.height,
      page: ii.descriptionurl,
      original: ii.url,
      artist: strip(m.Artist?.value).slice(0, 120),
      license: strip(m.LicenseShortName?.value),
      licenseUrl: m.LicenseUrl?.value ?? null,
      lat: p.coordinates?.[0]?.lat ?? null,
      lng: p.coordinates?.[0]?.lon ?? null,
    },
  };
}

async function nearby(fort) {
  const j = await api({ generator: 'geosearch', ggscoord: `${fort.lat}|${fort.lng}`, ggsradius: '2500', ggsnamespace: '6', ggslimit: '300', ...LIGHT });
  return j.query?.pages ?? [];
}

async function byName(name) {
  if (!name || name.replace(/\s/g, '').length < 4) return [];
  const j = await api({ generator: 'search', gsrsearch: `filetype:bitmap "${name}"`, gsrnamespace: '6', gsrlimit: '100', ...LIGHT });
  return j.query?.pages ?? [];
}

async function byCategory(name) {
  if (!name || name.replace(/\s/g, '').length < 4) return [];
  const s = await api({ list: 'search', srsearch: `intitle:"${name}"`, srnamespace: '14', srlimit: '10' });
  const want = name.toLowerCase();
  const cat = (s.query?.search ?? []).map((x) => x.title).find((t) => {
    const l = t.toLowerCase();
    return l.includes(want) && /fort|killa|qila|gad|durg|किल्ला/.test(l);
  });
  if (!cat) return [];
  const out = [];
  let cont = {};
  for (let page = 0; page < 3; page++) {
    const j = await api({ generator: 'categorymembers', gcmtitle: cat, gcmtype: 'file', gcmlimit: '300', ...LIGHT, ...cont });
    out.push(...(j.query?.pages ?? []));
    if (!j.continue) break;
    cont = j.continue;
  }
  return out.map((p) => ({ ...p, fromCategory: cat }));
}

// Stop early when Commons answers nothing usable, instead of retrying for an hour.
let failures = 0;
const result = {};
const maybe = [];
const stats = { forts: forts.length, panoForts: 0, panos: 0, maybe: 0 };
let i = 0;
for (const fort of forts) {
  i++;
  const pages = [];
  for (const [how, fn, arg] of [
    ['near', nearby, fort],
    ['name', byName, fort.en],
    ['name', byName, fort.mr],
    ['cat', byCategory, fort.en],
  ]) {
    try {
      for (const p of await fn(arg)) pages.push({ how, p });
    } catch (e) {
      console.warn(`${fort.id} ${how}: ${e.message}`);
      if (++failures >= 12 && i <= 5) throw new Error('Commons keeps failing, stopping');
    }
    await sleep(60);
  }
  const seen = new Set();
  const wide = [];
  for (const { how, p } of pages) {
    if (seen.has(p.title)) continue;
    seen.add(p.title);
    const ii = p.imageinfo?.[0];
    const r = ii ? ii.width / ii.height : 0;
    if (ii && /^image\/(jpeg|png)$/.test(ii.mime) && r > 1.97 && r < 2.03 && ii.width >= 3000) wide.push({ how, title: p.title });
  }
  const full = new Map();
  for (let k = 0; k < wide.length; k += 40) {
    try {
      const j = await api({ titles: wide.slice(k, k + 40).map((w) => w.title).join('|'), ...FILE_PROPS });
      for (const p of j.query?.pages ?? []) full.set(p.title, p);
    } catch (e) {
      console.warn(`${fort.id} details: ${e.message}`);
    }
  }
  const found = [];
  for (const { how, title } of wide) {
    const p = full.get(title);
    if (!p) continue;
    const v = judge(p);
    if (!v) continue;
    const { lat, lng } = v.item;
    const d = lat != null ? Math.round(dist(fort.lat, fort.lng, lat, lng)) : null;
    // Found by name or category with a location far from the fort: some other place of the same name.
    if (d != null && d > 3000) continue;
    // Found near the fort but over 800 m from it: only when the file or its categories name the
    // fort, so caves or villages at its foot aren't shown as the fort.
    if (how === 'near' && d != null && d > 800 && !namesFort(p, fort)) continue;
    // Found by name with no location: only when the file name itself names the fort.
    if (how === 'name' && d == null && !v.item.file.toLowerCase().includes((fort.en ?? '').toLowerCase())) continue;
    if (v.tagged) found.push({ ...v.item, how, distance: d });
    else maybe.push(`${fort.en} [${how}${d != null ? ` ${d} m` : ''}] ${v.item.file}`);
  }
  if (found.length) {
    result[fort.id] = found;
    stats.panoForts++;
    stats.panos += found.length;
  }
  if (i % 25 === 0) console.log(`${i}/${forts.length}`, JSON.stringify(stats));
}
stats.maybe = maybe.length;
writeFileSync(OUT, JSON.stringify({ generated: new Date().toISOString(), panos: result }));
console.log('done', JSON.stringify(stats));
for (const f of forts) {
  for (const p of result[f.id] ?? []) console.log(`pano ${f.en}: [${p.how}${p.distance != null ? ` ${p.distance} m` : ''}] ${p.file} (${p.width}x${p.height}, ${p.license})`);
}
for (const m of maybe) console.log(`maybe ${m}`);
