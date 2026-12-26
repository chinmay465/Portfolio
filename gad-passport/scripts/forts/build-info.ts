// Turns scripts/forts/info-raw.json (from fetch-info.mjs) and, when present,
// scripts/forts/panos-raw.json (from fetch-panos.mjs) into src/data/fort-info.json:
// history text cut to a readable length at a paragraph end, and up to six 360° photos a fort.
//   npm run forts:info
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { FortInfo } from '../../src/data/fortInfo';

export const MAX_CHARS = 3000;
export const MAX_PANOS = 6;

/** Keeps whole paragraphs up to `max` characters; never leaves a heading with nothing after it. */
export function trimText(text: string, max = MAX_CHARS): string {
  const out: string[] = [];
  let used = 0;
  for (const line of text.split('\n')) {
    const heading = /^==.*==$/.test(line);
    if (!heading && used > 0 && used + line.length > max) break;
    out.push(line);
    if (!heading) used += line.length;
  }
  while (out.length && /^==.*==$/.test(out[out.length - 1])) out.pop();
  return out.join('\n');
}

export function buildInfo(raw: Record<string, FortInfo>): Record<string, FortInfo> {
  const out: Record<string, FortInfo> = {};
  for (const [id, x] of Object.entries(raw)) {
    const e: FortInfo = {};
    for (const lang of ['mr', 'en'] as const) {
      const a = x[lang];
      if (a?.text) e[lang] = { title: a.title, url: a.url, text: trimText(a.text) };
    }
    const seen = new Set<string>();
    const panos = (x.panos ?? [])
      .filter((p) => !seen.has(p.file) && seen.add(p.file))
      .sort((a, b) => b.width - a.width)
      .slice(0, MAX_PANOS)
      .map(({ file, width, height, page, original, artist, license, licenseUrl }) => ({
        file,
        width,
        height,
        page,
        original: original.split(/[?#]/)[0],
        artist,
        license,
        licenseUrl,
      }));
    if (panos.length) e.panos = panos;
    if (Object.keys(e).length) out[id] = e;
  }
  return out;
}

/** Adds the 360° photos found by the wider search to the raw info, by fort id. */
export function addPanos(raw: Record<string, FortInfo>, panos: Record<string, NonNullable<FortInfo['panos']>>) {
  for (const [id, list] of Object.entries(panos)) {
    raw[id] = { ...(raw[id] ?? {}), panos: [...(raw[id]?.panos ?? []), ...list] };
  }
  return raw;
}

if (process.argv[1]?.endsWith('build-info.ts')) {
  const raw = JSON.parse(readFileSync(new URL('./info-raw.json', import.meta.url), 'utf8')).info;
  const panosFile = new URL('./panos-raw.json', import.meta.url);
  if (existsSync(panosFile)) addPanos(raw, JSON.parse(readFileSync(panosFile, 'utf8')).panos);
  const out = buildInfo(raw);
  writeFileSync(new URL('../../src/data/fort-info.json', import.meta.url), JSON.stringify(out));
  const n = Object.values(out);
  console.log(
    `fort-info: ${n.length} forts, mr ${n.filter((x) => x.mr).length}, en ${n.filter((x) => x.en).length}, ` +
      `360 ${n.filter((x) => x.panos).length} forts / ${n.reduce((k, x) => k + (x.panos?.length ?? 0), 0)} photos`,
  );
}
