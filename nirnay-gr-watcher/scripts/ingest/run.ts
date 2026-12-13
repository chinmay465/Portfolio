/**
 * Ingest job: reads the newest GRs from the portal, pulls each new PDF's text, summarises it
 * and writes the feed (index.json + days/<date>.json) into DATA_DIR. The GitHub Actions workflow
 * .github/workflows/nirnay-feed.yml runs it and pushes DATA_DIR to the nirnay-data branch.
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { buildIndex, dayFileName, mergeDays, storedText } from '../../src/core/feed';
import { istDate } from '../../src/core/dates';
import { summarize, textQuality } from '../../src/core/summary';
import type { DayFile, FeedIndex, Gr } from '../../src/core/types';
import { parseListing, type ListingRow, type NextPage } from './listing';
import { ocrPdf } from './ocr';
import { pdfText } from './pdf';

export const LISTING_URL = 'https://gr.maharashtra.gov.in/1145/Government-Resolutions';
const USER_AGENT = 'Nirnay GR watcher (+https://github.com/chinmay465/portfolio/tree/main/nirnay-gr-watcher)';
const MAX_PDF_BYTES = 25 * 1024 * 1024;

export interface IngestOptions {
  dataDir: string;
  maxPages: number;
  maxNew: number;
  delayMs: number;
  now?: Date;
  fetchImpl?: typeof fetch;
  log?: (line: string) => void;
  /** Reads a PDF by OCR; returns null when OCR isn't installed. Defaults to Tesseract. */
  ocr?: (pdf: Uint8Array) => Promise<string | null>;
}

export interface IngestResult {
  pages: number;
  rowsSeen: number;
  newItems: number;
  warnings: string[];
}

/** Keeps the portal's session cookie between requests; ASP.NET paging needs it. */
class Session {
  private cookies = new Map<string, string>();
  constructor(
    private readonly fetchImpl: typeof fetch,
    private readonly delayMs: number,
  ) {}

  async request(url: string, init: RequestInit = {}): Promise<Response> {
    if (this.delayMs) await new Promise((r) => setTimeout(r, this.delayMs));
    const headers = new Headers(init.headers);
    headers.set('User-Agent', USER_AGENT);
    if (this.cookies.size) headers.set('Cookie', [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; '));
    const res = await this.fetchImpl(url, { ...init, headers, redirect: 'follow', signal: AbortSignal.timeout(60_000) });
    const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    for (const c of setCookies) {
      const [pair] = c.split(';');
      const eq = pair.indexOf('=');
      if (eq > 0) this.cookies.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
    }
    return res;
  }

  async page(next: NextPage | null, referer: string): Promise<string> {
    const res =
      !next || next.kind === 'get'
        ? await this.request(next?.url ?? LISTING_URL, { headers: { Referer: referer } })
        : await this.request(next.action, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded', Referer: referer },
            body: new URLSearchParams(next.fields).toString(),
          });
    if (!res.ok) throw new Error(`Listing page answered HTTP ${res.status}`);
    return res.text();
  }

  async pdf(url: string): Promise<Uint8Array> {
    const res = await this.request(url, { headers: { Referer: LISTING_URL } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const len = Number(res.headers.get('content-length') ?? 0);
    if (len > MAX_PDF_BYTES) throw new Error(`PDF is ${Math.round(len / 1e6)} MB, over the limit`);
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.length > MAX_PDF_BYTES) throw new Error('PDF over the size limit');
    if (String.fromCharCode(...buf.slice(0, 5)) !== '%PDF-') throw new Error('Not a PDF');
    return buf;
  }
}

export async function readDays(dataDir: string): Promise<DayFile[]> {
  let index: FeedIndex;
  try {
    index = JSON.parse(await readFile(path.join(dataDir, 'index.json'), 'utf8')) as FeedIndex;
  } catch {
    return [];
  }
  const days: DayFile[] = [];
  for (const entry of index.days) {
    try {
      days.push(JSON.parse(await readFile(path.join(dataDir, entry.file), 'utf8')) as DayFile);
    } catch {
      // A missing day file is rebuilt from whatever the portal still lists.
    }
  }
  return days;
}

export async function writeFeed(dataDir: string, days: DayFile[], index: FeedIndex): Promise<void> {
  await mkdir(path.join(dataDir, 'days'), { recursive: true });
  const keep = new Set(days.map((d) => path.basename(dayFileName(d.date))));
  for (const name of await readdir(path.join(dataDir, 'days'))) {
    if (name.endsWith('.json') && !keep.has(name)) await rm(path.join(dataDir, 'days', name));
  }
  for (const day of days) await writeFile(path.join(dataDir, dayFileName(day.date)), JSON.stringify(day));
  await writeFile(path.join(dataDir, 'index.json'), JSON.stringify(index, null, 1));
}

export async function ingest(opts: IngestOptions): Promise<IngestResult> {
  const log = opts.log ?? console.log;
  const now = opts.now ?? new Date();
  const session = new Session(opts.fetchImpl ?? fetch, opts.delayMs);
  const existing = await readDays(opts.dataDir);
  const known = new Set(existing.flatMap((d) => d.items.map((g) => g.code)));
  const warnings: string[] = [];

  const fresh: ListingRow[] = [];
  let next: NextPage | null = null;
  let referer = LISTING_URL;
  let pages = 0;
  let rowsSeen = 0;
  while (pages < opts.maxPages) {
    const html = await session.page(next, referer);
    const page = parseListing(html, next?.kind === 'get' ? next.url : LISTING_URL);
    pages++;
    if (page.rows.length === 0) {
      if (pages === 1) throw new Error('The listing page had no GR rows. The page layout may have changed, or the portal blocked the request.');
      warnings.push(`Page ${pages} had no GR rows, so paging stopped there.`);
      break;
    }
    rowsSeen += page.rows.length;
    const newRows = page.rows.filter((r) => !known.has(r.code) && !fresh.some((f) => f.code === r.code));
    fresh.push(...newRows);
    log(`Page ${pages}: ${page.rows.length} rows, ${newRows.length} new`);
    // Caught up: everything on this page was already stored.
    if (newRows.length === 0 && known.size > 0) break;
    if (!page.next) {
      if (pages === 1 && newRows.length === page.rows.length && known.size > 0)
        warnings.push('Every GR on page 1 was new but no next-page link was found, so some GRs may have been missed.');
      break;
    }
    referer = next?.kind === 'get' ? next.url : LISTING_URL;
    next = page.next;
  }
  if (pages >= opts.maxPages && fresh.length) warnings.push(`Stopped after ${opts.maxPages} pages.`);

  // Oldest first, so a capped run fills in order and the next run carries on.
  const todo = (opts.maxNew > 0 ? fresh.slice(-opts.maxNew) : []).reverse();
  if (fresh.length > todo.length) warnings.push(`${fresh.length - todo.length} newer GRs left for the next run.`);
  const ocr = opts.ocr ?? ocrPdf;
  let ocrUsed = 0;
  let noOcr = 0;
  const items: Gr[] = [];
  for (const row of todo) {
    let raw = '';
    let bytes: Uint8Array | undefined;
    try {
      bytes = await session.pdf(row.pdfUrl);
      // pdf.js takes over the buffer it is given, so it gets a copy; OCR may need the bytes.
      raw = await pdfText(bytes.slice());
    } catch (err) {
      warnings.push(`${row.code}: could not read the PDF (${(err as Error).message}).`);
    }
    // A garbled or missing text layer: read the printed page instead.
    if (bytes && textQuality(raw) !== 'good') {
      try {
        const ocred = await ocr(bytes);
        if (ocred === null) noOcr++;
        else if (textQuality(ocred) === 'good') {
          raw = ocred;
          ocrUsed++;
        }
      } catch (err) {
        warnings.push(`${row.code}: OCR failed (${(err as Error).message}).`);
      }
    }
    items.push({
      ...row,
      firstSeen: now.toISOString(),
      summary: summarize(row.title, raw),
      text: storedText(raw),
    });
    log(`  ${row.code} ${row.date} ${items[items.length - 1].summary.quality}`);
  }

  if (ocrUsed) log(`Read ${ocrUsed} of ${todo.length} GRs by OCR.`);
  if (noOcr) warnings.push(`${noOcr} GRs have a garbled text layer and OCR is not installed, so they get no summary.`);

  const { days, added } = mergeDays(existing, items, istDate(now));
  const result: IngestResult = { pages, rowsSeen, newItems: added, warnings };
  await writeFeed(opts.dataDir, days, buildIndex(days, now.toISOString(), { at: now.toISOString(), ...result }));
  return result;
}
