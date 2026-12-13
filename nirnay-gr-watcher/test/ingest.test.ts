import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { parseListing } from '../scripts/ingest/listing';
import { pdfText } from '../scripts/ingest/pdf';
import { ingest, LISTING_URL } from '../scripts/ingest/run';
import type { DayFile, FeedIndex } from '../src/core/types';

const page1 = readFileSync(new URL('./fixtures/listing-page1.html', import.meta.url), 'utf8');
const page2 = readFileSync(new URL('./fixtures/listing-page2.html', import.meta.url), 'utf8');
const realOcr = readFileSync(new URL('./fixtures/gr-ocr-real.txt', import.meta.url), 'utf8');

/** A one-page PDF with the given ASCII lines (Helvetica), built by hand with a correct xref. */
function tinyPdf(lines: string[]): Uint8Array {
  const stream = `BT /F1 12 Tf 72 720 Td ${lines.map((l, i) => `${i ? '0 -16 Td ' : ''}(${l}) Tj`).join(' ')} ET`;
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}

test('listing: rows by header, Devanagari digits, relative PDF links, bad rows skipped', () => {
  const { rows, next } = parseListing(page1, LISTING_URL);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0], {
    code: '202612111719071907',
    title: rows[0].title,
    department: 'सामान्य प्रशासन विभाग (२४ जून २०२६ पासून)',
    date: '2026-12-11',
    sizeKB: 159,
    pdfUrl: 'https://gr.maharashtra.gov.in/Site/Upload/Government%20Resolutions/Marathi/202612111719071907.pdf',
  });
  assert.match(rows[0].title, /^महाराष्ट्र शासकीय कर्मचाऱ्यांच्या बदल्यांचे/);
  assert.equal(rows[1].code, '202612111600001234');
  assert.equal(rows[1].date, '2026-12-11');
  assert.equal(rows[1].sizeKB, 1206);
  assert.equal(rows[2].date, '2026-12-10');
  assert.equal(rows[2].sizeKB, null);
  assert.equal(rows[2].pdfUrl, 'https://gr.maharashtra.gov.in/Site/Upload/Government%20Resolutions/Marathi/202612101130205501.pdf');
  if (!next || next.kind !== 'postback') return assert.fail('expected a postback pager');
  assert.equal(next.target, 'dnn$ctr$Pager');
  assert.equal(next.argument, 'Next');
  assert.equal(next.action, 'https://gr.maharashtra.gov.in/1145/Government-Resolutions');
  assert.deepEqual(next.fields, {
    __VIEWSTATE: 'abc123',
    __EVENTVALIDATION: 'ev456',
    'dnn$ctr$Dept': '0',
    'dnn$ctr$Keyword': '',
    'dnn$ctr$Captcha': '',
    __EVENTTARGET: 'dnn$ctr$Pager',
    __EVENTARGUMENT: 'Next',
  });
});

test('listing: header-less table uses the default column order and a GET pager', () => {
  const { rows, next } = parseListing(page2, LISTING_URL);
  assert.deepEqual(rows.map((r) => r.code), ['202612091045103301', '202612091200000101']);
  assert.equal(rows[0].department, 'महसूल व वन विभाग');
  assert.deepEqual(next, { kind: 'get', url: 'https://gr.maharashtra.gov.in/1145/Government-Resolutions?page=3' });
  assert.deepEqual(parseListing('<html><body>Service unavailable</body></html>', LISTING_URL), { rows: [], next: null });
});

test('pdf: text comes out line by line', async () => {
  const text = await pdfText(tinyPdf(['Shasan Nirnay', 'Line two']));
  assert.deepEqual(text.split('\n').map((l) => l.trim()), ['Shasan Nirnay', 'Line two']);
});

test('ingest: pages through, reads PDFs, writes the feed, and stops once caught up', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'nirnay-'));
  const calls: string[] = [];
  const pdf = tinyPdf(['Shasan Nirnay']);
  const fakeFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push(`${init?.method ?? 'GET'} ${url}`);
    if (url.endsWith('.pdf')) {
      if (url.includes('202612091200000101')) return new Response('nope', { status: 404 });
      return new Response(Buffer.from(pdf), { headers: { 'content-type': 'application/pdf' } });
    }
    if (init?.method === 'POST') {
      assert.match(String(init.body), /__EVENTARGUMENT=Next/);
      assert.equal(new Headers(init.headers).get('cookie'), 'ASP.NET_SessionId=s1');
      return new Response(page2);
    }
    if (url.includes('page=3')) return new Response('<html></html>');
    return new Response(page1, { headers: { 'set-cookie': 'ASP.NET_SessionId=s1; path=/; HttpOnly' } });
  }) as typeof fetch;

  // The tiny PDFs have no usable text, so each one goes to OCR, which returns a real GR's OCR text.
  const ocrInputs: string[] = [];
  const ocr = async (bytes: Uint8Array) => {
    ocrInputs.push(Buffer.from(bytes.subarray(0, 5)).toString('latin1'));
    return realOcr;
  };
  const now = new Date('2026-12-13T06:00:00Z');
  const first = await ingest({ dataDir: dir, maxPages: 5, maxNew: 50, delayMs: 0, now, fetchImpl: fakeFetch, log: () => {}, ocr });
  // OCR got the whole PDF each time (pdf.js must not take the buffer away from it); not for the 404.
  assert.deepEqual(ocrInputs, ['%PDF-', '%PDF-', '%PDF-', '%PDF-']);
  assert.equal(first.pages, 3);
  assert.equal(first.rowsSeen, 5);
  assert.equal(first.newItems, 5);
  assert.deepEqual(
    first.warnings.filter((w) => w.includes('could not read the PDF')).map((w) => w.slice(0, 18)),
    ['202612091200000101'],
  );
  assert.ok(first.warnings.some((w) => w.includes('Page 3 had no GR rows')));
  const index = JSON.parse(await readFile(path.join(dir, 'index.json'), 'utf8')) as FeedIndex;
  assert.deepEqual(index.days.map((d) => [d.date, d.count]), [
    ['2026-12-11', 2],
    ['2026-12-10', 1],
    ['2026-12-09', 2],
  ]);
  assert.deepEqual((await readdir(path.join(dir, 'days'))).sort(), ['2026-12-09.json', '2026-12-10.json', '2026-12-11.json']);
  const day = JSON.parse(await readFile(path.join(dir, 'days/2026-12-11.json'), 'utf8')) as DayFile;
  const da = day.items.find((g) => g.code === '202612111600001234')!;
  assert.deepEqual(da.summary.tags, ['da']);
  assert.equal(da.summary.quality, 'good');
  assert.match(da.summary.points[0], /विलंबास प्रतिबंध/);
  assert.equal(da.firstSeen, now.toISOString());
  const failed = (JSON.parse(await readFile(path.join(dir, 'days/2026-12-09.json'), 'utf8')) as DayFile).items.find(
    (g) => g.code === '202612091200000101',
  )!;
  assert.equal(failed.summary.quality, 'none');
  assert.deepEqual(failed.summary.tags, ['holiday']);

  // Second run: page 1 is all known, so it stops there and adds nothing.
  calls.length = 0;
  const second = await ingest({ dataDir: dir, maxPages: 5, maxNew: 50, delayMs: 0, fetchImpl: fakeFetch, log: () => {}, ocr });
  assert.deepEqual([second.pages, second.newItems], [1, 0]);
  assert.deepEqual(calls, [`GET ${LISTING_URL}`]);
});

test('ingest: an empty first page fails loudly and writes nothing', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'nirnay-'));
  const blocked = (async () => new Response('<html>Access Denied</html>')) as unknown as typeof fetch;
  await assert.rejects(
    ingest({ dataDir: dir, maxPages: 3, maxNew: 5, delayMs: 0, fetchImpl: blocked, log: () => {} }),
    /no GR rows/,
  );
  assert.deepEqual(await readdir(dir), []);
});

test('ingest: without OCR installed, a garbled GR is kept with a warning', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'nirnay-'));
  const pdf = tinyPdf(['Shasan Nirnay']);
  const fakeFetch = (async (input: string | URL | Request) =>
    String(input).endsWith('.pdf')
      ? new Response(Buffer.from(pdf))
      : new Response(String(input).includes('page=3') ? '<html></html>' : page2)) as typeof fetch;
  const result = await ingest({ dataDir: dir, maxPages: 1, maxNew: 5, delayMs: 0, fetchImpl: fakeFetch, log: () => {}, ocr: async () => null });
  assert.equal(result.newItems, 2);
  assert.ok(result.warnings.some((w) => w.includes('OCR is not installed')));
});
