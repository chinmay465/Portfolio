// Downloads, for every fort in src/data/forts.json, the reading text and 360° photos shown on
// its page, and writes scripts/forts/info-raw.json. Needs the network, so it runs in GitHub
// Actions (.github/workflows/gad-forts.yml, job "info"). No dependencies.
//
//   node scripts/forts/fetch-info.mjs [out.json]
//
//  - History: the Marathi and English Wikipedia articles (titles from Wikidata, or a nearby
//    article whose title names the fort). Plain text, cut to a few thousand characters, with
//    section headings. Wikipedia text is CC BY-SA 4.0; the app links each article.
//  - 360° photos: Wikimedia Commons images taken within about a kilometre of the fort that
//    are full spherical panoramas (equirectangular, 2:1, in a 360°/equirectangular category).
//    Commons files are freely licensed; the app shows author and licence with each one.
// `npm run forts:info` turns the raw file into src/data/fort-info.json.

import { readFileSync, writeFileSync } from 'node:fs';

const OUT = process.argv[2] ?? new URL('./info-raw.json', import.meta.url).pathname;
const UA = 'gad-passport-dataset/1.0 (+https://github.com/chinmay465/Portfolio)';
const forts = JSON.parse(readFileSync(new URL('../../src/data/forts.json', import.meta.url), 'utf8')).forts;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(host, params) {
  const url = `https://${host}/w/api.php?` + new URLSearchParams({ format: 'json', formatversion: '2', maxlag: '5', ...params });
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
      const text = await res.text();
      if (res.ok) {
        const j = JSON.parse(text);
        if (j.error?.code === 'maxlag') throw new Error('maxlag');
        if (j.error) throw new Error(JSON.stringify(j.error).slice(0, 200));
        return j;
      }
      console.warn(`${host} ${res.status} (attempt ${attempt}): ${text.slice(0, 200)}`);
    } catch (e) {
      console.warn(`${host} ${e.message} (attempt ${attempt})`);
    }
    await sleep(3000 * attempt);
  }
  throw new Error(`${host} failed: ${url}`);
}

const norm = (s) =>
  (s ?? '')
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/\b(fort|killa|qila|durg)\b/g, '')
    .replace(/(किल्ला|दुर्ग)/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '');

// A nearby article whose title names the fort, for forts Wikidata gave no article.
async function findNearby(lang, fort) {
  const name = lang === 'mr' ? fort.mr : fort.en;
  if (!name || norm(name).length < 3) return null;
  const j = await api(`${lang}.wikipedia.org`, {
    action: 'query',
    list: 'geosearch',
    gscoord: `${fort.lat}|${fort.lng}`,
    gsradius: '3000',
    gslimit: '20',
  });
  const want = norm(name);
  const hit = (j.query?.geosearch ?? []).find((g) => norm(g.title) === want);
  return hit?.title ?? null;
}

const SKIP_SECTIONS =
  /^(references|notes|external links|see also|gallery|further reading|bibliography|sources|citations|images|photo gallery|संदर्भ|संदर्भ आणि नोंदी|बाह्य दुवे|हे सुद्धा पहा|हेही पहा|चित्रदालन|छायाचित्रे|चित्रे|नोंदी|बाह्य दुवा|स्रोत)$/i;

async function article(lang, title) {
  const j = await api(`${lang}.wikipedia.org`, {
    action: 'query',
    prop: 'extracts|info',
    explaintext: '1',
    exsectionformat: 'wiki',
    inprop: 'url',
    redirects: '1',
    titles: title,
  });
  const p = j.query?.pages?.[0];
  if (!p || p.missing || !p.extract) return null;
  // Keep the intro and the sections worth reading, dropping reference lists and galleries.
  const out = [];
  let skip = false;
  for (const raw of p.extract.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const h = line.match(/^(=+)\s*(.*?)\s*=+$/);
    if (h) {
      skip = SKIP_SECTIONS.test(h[2]) || (skip && h[1].length > 2);
      if (!skip && h[1].length === 2) out.push(`== ${h[2]} ==`);
      continue;
    }
    if (!skip) out.push(line);
  }
  // Drop headings left with nothing under them.
  const lines = out.filter((l, i) => !(l.startsWith('== ') && (i === out.length - 1 || out[i + 1].startsWith('== '))));
  return { title: p.title, url: p.fullurl, text: lines.join('\n') };
}

const PANO_CAT = /360|equirectangular|spherical panoram|photosphere|photo sphere/i;
const strip = (html) => (html ?? '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

async function panoramas(fort) {
  const radius = fort.zone ? 1200 : Math.min(1500, fort.radius + 700);
  const j = await api('commons.wikimedia.org', {
    action: 'query',
    generator: 'geosearch',
    ggscoord: `${fort.lat}|${fort.lng}`,
    ggsradius: String(radius),
    ggsnamespace: '6',
    ggslimit: '200',
    prop: 'imageinfo|categories|coordinates',
    iiprop: 'url|size|mime|extmetadata',
    iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|ObjectName',
    cllimit: 'max',
    colimit: 'max',
  });
  const pages = j.query?.pages ?? [];
  let wide = 0;
  const found = [];
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii || !/^image\/(jpeg|png)$/.test(ii.mime)) continue;
    const ratio = ii.width / ii.height;
    const twoToOne = ratio > 1.97 && ratio < 2.03 && ii.width >= 3000;
    if (twoToOne) wide++;
    const cats = (p.categories ?? []).map((c) => c.title);
    const catHit = cats.some((c) => PANO_CAT.test(c));
    if (!twoToOne || !catHit) continue;
    const m = ii.extmetadata ?? {};
    found.push({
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
    });
  }
  return { found, wide, scanned: pages.length };
}

const info = {};
const stats = { forts: forts.length, en: 0, mr: 0, enNearby: 0, mrNearby: 0, panoForts: 0, panos: 0, wideNotTagged: 0 };
let i = 0;
for (const fort of forts) {
  i++;
  const entry = {};
  for (const lang of ['mr', 'en']) {
    try {
      let title = fort.wiki?.[lang] ?? null;
      if (!title) {
        title = await findNearby(lang, fort);
        if (title) stats[`${lang}Nearby`]++;
      }
      if (title) {
        const a = await article(lang, title);
        if (a && a.text.length > 80) {
          entry[lang] = a;
          stats[lang]++;
        }
      }
    } catch (e) {
      console.warn(`${fort.id} ${lang}: ${e.message}`);
    }
    await sleep(80);
  }
  try {
    const p = await panoramas(fort);
    stats.wideNotTagged += p.wide - p.found.length;
    if (p.found.length) {
      entry.panos = p.found;
      stats.panoForts++;
      stats.panos += p.found.length;
    }
  } catch (e) {
    console.warn(`${fort.id} commons: ${e.message}`);
  }
  info[fort.id] = entry;
  if (i % 25 === 0) console.log(`${i}/${forts.length}`, JSON.stringify(stats));
  await sleep(80);
}

writeFileSync(OUT, JSON.stringify({ generated: new Date().toISOString(), info }));
console.log('done', JSON.stringify(stats));
for (const f of forts) {
  const p = info[f.id]?.panos;
  if (p) console.log(`pano ${f.en}: ${p.length} (${p.map((x) => x.file).join(' | ').slice(0, 200)})`);
}
