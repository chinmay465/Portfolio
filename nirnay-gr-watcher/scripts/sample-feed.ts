/**
 * Writes a small sample feed (made-up GRs built from the test fixtures) for local development
 * and the CI screenshot test. Not real data.
 *
 *   npm run sample-feed -- <out-dir>
 *   EXPO_PUBLIC_FEED_BASE=http://localhost:4310 npm run web
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildIndex, mergeDays, shiftDate, storedText } from '../src/core/feed';
import { istDate } from '../src/core/dates';
import { summarize } from '../src/core/summary';
import type { Gr } from '../src/core/types';
import { writeFeed } from './ingest/run';

const fixture = (name: string) => readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../test/fixtures', name), 'utf8');
const clean = fixture('gr-clean.txt');
const noisy = fixture('gr-noisy.txt');

const now = new Date();
const today = istDate(now);
let n = 0;
function make(daysAgo: number, department: string, title: string, text: string): Gr {
  const date = shiftDate(today, -daysAgo);
  const code = `${date.replace(/-/g, '')}${String(100000 + n++).padStart(10, '0')}`;
  return {
    code,
    title,
    department,
    date,
    sizeKB: 120 + n * 37,
    pdfUrl: `https://gr.maharashtra.gov.in/Site/Upload/Government%20Resolutions/Marathi/${code}.pdf`,
    firstSeen: new Date(now.getTime() - daysAgo * 86400_000 - n * 60_000).toISOString(),
    summary: summarize(title, text),
    text: storedText(text),
  };
}

const items: Gr[] = [
  make(0, 'वित्त विभाग (२४ जून २०२६ पासून)', 'राज्य शासकीय कर्मचाऱ्यांना सुधारित वेतन संरचनेतील महागाई भत्त्याच्या दरात सुधारणा', clean),
  make(0, 'सामान्य प्रशासन विभाग (२४ जून २०२६ पासून)', 'शासकीय कर्मचाऱ्यांच्या बदल्यांचे विनियमन अधिनियमाची प्रभावी अंमलबजावणी', noisy),
  make(0, 'शालेय शिक्षण व क्रीडा विभाग', 'जिल्हा परिषद शाळांतील शिक्षकांच्या आंतरजिल्हा बदलीबाबत', ''),
  make(1, 'महसूल व वन विभाग', 'अवकाळी पावसामुळे झालेल्या पिकांच्या नुकसानीसाठी शेतकऱ्यांना मदत', ''),
  make(1, 'सार्वजनिक आरोग्य विभाग', 'जिल्हा रुग्णालयांसाठी वैद्यकीय अधिकाऱ्यांची पदनिर्मिती', ''),
  make(2, 'सामान्य प्रशासन विभाग', 'सन २०२७ च्या सार्वजनिक सुट्ट्या जाहीर करण्याबाबत', ''),
  make(3, 'ग्रामविकास विभाग', 'ग्रामपंचायतींना पंधराव्या वित्त आयोगाचा निधी वितरित करण्याबाबत', ''),
];

const out = path.resolve(process.argv[2] ?? 'sample-feed');
const { days } = mergeDays([], items, today);
const lastRun = { at: now.toISOString(), pages: 1, rowsSeen: items.length, newItems: items.length, warnings: [] };
writeFeed(out, days, buildIndex(days, now.toISOString(), lastRun)).then(() =>
  console.log(`Sample feed with ${items.length} GRs written to ${out}`),
);
