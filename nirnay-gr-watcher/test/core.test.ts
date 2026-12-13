import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { formatDate, istDate, parsePortalDate } from '../src/core/dates';
import { buildIndex, mergeDays, storedText } from '../src/core/feed';
import { alertHits, alertReasons, expandKeyword, search } from '../src/core/match';
import { cleanPoint, extractFacts, garbleRate, orderSection, summarize, textQuality } from '../src/core/summary';
import { baseDepartment, repairPdfText, searchKey, toAsciiDigits } from '../src/core/text';
import { topicsFor } from '../src/core/topics';
import type { Gr } from '../src/core/types';

const clean = readFileSync(new URL('./fixtures/gr-clean.txt', import.meta.url), 'utf8');
const noisy = readFileSync(new URL('./fixtures/gr-noisy.txt', import.meta.url), 'utf8');

function gr(partial: Partial<Gr> & { code: string }): Gr {
  return {
    title: 'शीर्षक',
    department: 'वित्त विभाग',
    date: '2026-12-11',
    sizeKB: 100,
    pdfUrl: `https://example.invalid/${partial.code}.pdf`,
    firstSeen: '2026-12-11T10:00:00.000Z',
    summary: { points: [], facts: [], tags: [], quality: 'none' },
    ...partial,
  };
}

test('dates: portal formats, Devanagari digits, bad dates', () => {
  assert.equal(parsePortalDate('11-12-2026'), '2026-12-11');
  assert.equal(parsePortalDate('११/१२/२०२६'), '2026-12-11');
  assert.equal(parsePortalDate('1-2-2026'), '2026-02-01');
  assert.equal(parsePortalDate('31-02-2026'), null);
  assert.equal(parsePortalDate('n/a'), null);
  assert.equal(formatDate('2026-12-11', 'en'), '11 Dec 2026');
  assert.equal(formatDate('2026-12-11', 'mr'), '११ डिसें २०२६');
  assert.equal(istDate(new Date('2026-12-13T20:00:00Z')), '2026-12-14');
});

test('text: digits, repairs, keys, departments', () => {
  assert.equal(toAsciiDigits('सन २०२६'), 'सन 2026');
  assert.equal(repairPdfText('कममचाऱयाांच्या  \n\n\n\nबदल'), 'कममचाऱयांच्या\n\nबदल');
  assert.equal(searchKey('  DA, महागाई‌ भत्ता!  ५५% '), 'da महागाई भत्ता 55%');
  assert.equal(baseDepartment('सामान्य प्रशासन विभाग (२४ जून २०२६ पासून)'), 'सामान्य प्रशासन विभाग');
  assert.equal(baseDepartment('वित्त विभाग'), 'वित्त विभाग');
});

test('topics: from the title first, Latin words match whole words only', () => {
  assert.deepEqual(topicsFor('महागाई भत्त्याच्या दरात सुधारणा'), ['da']);
  assert.deepEqual(topicsFor('जिल्हा परिषद शाळांतील शिक्षकांच्या आंतरजिल्हा बदलीबाबत'), ['transfer', 'teachers']);
  assert.deepEqual(topicsFor('data centre policy'), []);
  // Real titles from the portal's first page on 11 December 2026.
  assert.deepEqual(topicsFor('महाराष्ट्र शासकीय कर्मचाऱ्यांच्या बदल्यांचे विनियमन आणि शासकीय कर्तव्ये पार पाडताना होणाऱ्या विलंबास'), ['transfer']);
  assert.deepEqual(topicsFor('नियोजन विभागांतर्गत महसुली व भांडवली खर्चाकरिता नवीन लेखाशीर्षांना मान्यता देण्याबाबत.'), ['budget']);
  assert.deepEqual(topicsFor('राज्य माहिती आयोगासाठी नवीन भांडवील लेखाशिर्ष निर्माण करणेबाबत'), ['budget']);
  assert.deepEqual(topicsFor('PA-22 अंतर्गत अपेक्षित असलेली कार्यवाही प्रभावीपणे व कालमर्यादेत पूर्ण करण्यासाठी समिती गठित करण्याबाबत.'), ['committee']);
  assert.deepEqual(topicsFor('मुख्यमंत्री समृद्ध पंचायतराज अभियान सन 2025-26 अंतर्गत तालुकास्तरीय अत्युत्कृष्ट ग्रामपंचायत (जिल्हा- जालना)'), ['awards']);
  assert.deepEqual(topicsFor('मंत्रालय आहार/उपाहारगृहाच्या आस्थापनेवरील व्यवस्थापकीय बाजूच्या गट-ब (अराजपत्रित) व गट-क संवर्गातील'), ['cadre']);
  // Body text needs at least two mentions.
  assert.deepEqual(topicsFor('विविध बाबी', 'पेन्शन बाबत. पेन्शन प्रकरणे.'), ['pension']);
  assert.deepEqual(topicsFor('विविध बाबी', 'एकदा पेन्शन.'), []);
});

test('summary: clean GR gives the numbered order points and facts', () => {
  const s = summarize('महागाई भत्त्याच्या दरात सुधारणा', clean);
  assert.equal(s.quality, 'good');
  assert.deepEqual(s.tags, ['da']);
  assert.equal(s.points.length, 3);
  assert.match(s.points[0], /^राज्य शासकीय व इतर पात्र/);
  assert.match(s.points[0], /५८ टक्के/);
  assert.match(s.points[1], /थकबाकी/);
  assert.ok(s.facts.some((f) => /५८ टक्के/.test(f)), s.facts.join(' | '));
  assert.ok(s.facts.some((f) => /रु\. ८६० कोटी/.test(f)), s.facts.join(' | '));
  assert.ok(s.facts.some((f) => /दिनांक १ जुलै, २०२६ पासून/.test(f)), s.facts.join(' | '));
  // The boilerplate tail and the header's "शासन निर्णय क्रमांक" line stay out.
  assert.ok(!s.points.join(' ').includes('संकेतस्थळावर'));
  assert.ok(!orderSection(clean)!.includes('मभवा'));
});

test('summary: noisy text layer is flagged but still summarised', () => {
  assert.equal(textQuality(noisy), 'noisy');
  assert.equal(textQuality(clean), 'good');
  const s = summarize('बदल्यांचे विनियमन अधिनियमाची अंमलबजावणी', noisy);
  assert.equal(s.quality, 'noisy');
  assert.equal(s.points.length, 2);
  assert.match(s.points[0], /मावसक आढािा/);
  assert.ok(!s.points[1].includes('सदर'), s.points[1]);
  assert.deepEqual(s.tags, ['transfer']);
});

test('summary: no text means no points, tags from the title', () => {
  const s = summarize('सार्वजनिक सुट्टी जाहीर करण्याबाबत', '');
  assert.deepEqual(s, { points: [], facts: [], tags: ['holiday'], quality: 'none' });
  assert.equal(textQuality('abc def ghi jkl mno pqr stu vwx yz abc def ghi jkl mno pqr stu vwx yz abc def ghi jkl mno'), 'noisy');
});

test('facts: percentages and money, deduplicated across digit scripts', () => {
  assert.deepEqual(extractFacts('दर 5% व ५% आणि रुपये ५० लाख तसेच ₹ 1,20,000/-'), ['5%', 'रुपये ५० लाख', '₹ 1,20,000/-']);
});

test('alerts: topic keywords expand to Marathi phrases, departments match without notes', () => {
  assert.ok(expandKeyword('DA').includes('महागाई भत्ता'));
  assert.ok(expandKeyword('बदली').includes('transfer'));
  assert.deepEqual(expandKeyword('  '), []);
  const da = gr({ code: '1', title: 'महागाई भत्त्याच्या दरात सुधारणा' });
  const transfer = gr({
    code: '2',
    title: 'शिक्षकांच्या आंतरजिल्हा बदलीबाबत',
    department: 'शालेय शिक्षण व क्रीडा विभाग (२४ जून २०२६ पासून)',
    firstSeen: '2026-12-12T10:00:00.000Z',
  });
  const other = gr({ code: '3', title: 'रस्ते दुरुस्तीसाठी निधी', text: 'data entry' });
  const rules = { keywords: ['DA', 'transfer'], departments: ['शालेय शिक्षण व क्रीडा विभाग'] };
  assert.deepEqual(alertReasons(da, rules), ['DA']);
  assert.deepEqual(alertReasons(transfer, rules), ['transfer', 'शालेय शिक्षण व क्रीडा विभाग']);
  assert.deepEqual(alertReasons(other, rules), []);
  assert.deepEqual(
    alertHits([da, transfer, other], rules).map((h) => h.gr.code),
    ['2', '1'],
  );
  assert.deepEqual(
    alertHits([da, transfer, other], rules, '2026-12-11T12:00:00.000Z').map((h) => h.gr.code),
    ['2'],
  );
});

test('search: every word must match, title first, snippets from text', () => {
  const a = gr({ code: '1', title: 'शिक्षकांच्या बदलीबाबत', date: '2026-12-10' });
  const b = gr({ code: '2', title: 'विविध आदेश', text: 'या आदेशानुसार शिक्षकांच्या बदली प्रक्रियेस मुदतवाढ देण्यात येत आहे.' });
  const c = gr({ code: '3', title: 'निधी वितरण' });
  const hits = search([a, b, c], 'शिक्षक बदली');
  assert.deepEqual(hits.map((h) => h.gr.code), ['1', '2']);
  assert.equal(hits[0].snippet, null);
  assert.match(hits[1].snippet!, /मुदतवाढ/);
  assert.deepEqual(search([a, b, c], 'transfer').map((h) => h.gr.code), ['1', '2']);
  assert.deepEqual(search([a, b, c], '202612').length, 0);
  assert.deepEqual(search([a, b, c], '   '), []);
  assert.deepEqual(search([gr({ code: '202612111600001234' })], '202612111600001234').length, 1);
});

test('feed: merge keeps firstSeen, updates titles, groups by date and drops old days', () => {
  const old = gr({ code: '1', date: '2026-12-10', title: 'जुने', firstSeen: '2026-12-10T05:00:00.000Z' });
  const ancient = gr({ code: '9', date: '2026-01-01' });
  const { days, added } = mergeDays(
    [{ date: '2026-12-10', items: [old] }, { date: '2026-01-01', items: [ancient] }],
    [gr({ code: '1', date: '2026-12-10', title: 'नवे', firstSeen: '2026-12-13T05:00:00.000Z' }), gr({ code: '2', date: '2026-12-11' })],
    '2026-12-13',
  );
  assert.equal(added, 1);
  assert.deepEqual(days.map((d) => d.date), ['2026-12-11', '2026-12-10']);
  assert.equal(days[1].items[0].title, 'नवे');
  assert.equal(days[1].items[0].firstSeen, '2026-12-10T05:00:00.000Z');
  const index = buildIndex(days, '2026-12-13T00:00:00.000Z', undefined);
  assert.deepEqual(index.days, [
    { date: '2026-12-11', count: 1, file: 'days/2026-12-11.json' },
    { date: '2026-12-10', count: 1, file: 'days/2026-12-10.json' },
  ]);
  assert.equal(storedText('लहान'), undefined);
  assert.equal(storedText('अ'.repeat(20000))!.length, 15000);
});

// Real GR 202612111719071907 (11 December 2026): its PDF text layer as pdf.js reads it,
// and the same pages read by Tesseract's Marathi OCR.
const realGarbled = readFileSync(new URL('./fixtures/gr-garbled-real.txt', import.meta.url), 'utf8');
const realOcr = readFileSync(new URL('./fixtures/gr-ocr-real.txt', import.meta.url), 'utf8');
const realTitle =
  'महाराष्ट्र शासकीय कर्मचाऱ्यांच्या बदल्यांचे विनियमन आणि शासकीय कर्तव्ये पार पाडताना होणाऱ्या विलंबास प्रतिबंध अधिनियम, 2005 ची काटेकोर अंमलबजावणी करण्याकरिता मार्गदर्शक तत्त्वे विहित करण्याबाबत.';

test('real GR: the Sakal Marathi text layer is caught as garbled, the OCR text is not', () => {
  assert.ok(garbleRate(realGarbled) > 0.1, `garble rate ${garbleRate(realGarbled)}`);
  assert.equal(textQuality(realGarbled), 'noisy');
  assert.ok(garbleRate(realOcr) < 0.01, `garble rate ${garbleRate(realOcr)}`);
  assert.equal(textQuality(realOcr), 'good');
});

test('real GR: OCR text gives a clean summary of the circular', () => {
  const s = summarize(realTitle, realOcr);
  assert.equal(s.quality, 'good');
  assert.deepEqual(s.tags, ['transfer']);
  assert.ok(s.points.length >= 2);
  assert.match(s.points[0], /विलंबास प्रतिबंध अधिनियम/);
  for (const p of s.points) {
    assert.doesNotMatch(p, /वेबसाईटवर|संकेतांक|डिजी?टल स्वाक्षरी/);
    assert.doesNotMatch(p, /[॥$€]/);
  }
});

test('cleanPoint: drops OCR symbol soup, tables and trailing numbers', () => {
  assert.equal(
    cleanPoint('यांचा केंद्रीकृत डिजिटल संग्रह (58118॥260 1))9४। 80०५0") तयार करण्याच्या कामाचे सनियंत्रण करणे.'),
    'यांचा केंद्रीकृत डिजिटल संग्रह तयार करण्याच्या कामाचे सनियंत्रण करणे.',
  );
  assert.equal(cleanPoint('खालीलप्रमाणे समिती गठित करण्यात येत आहे :- अ.क्र. | पदनाम समितीतील स्थान'), 'खालीलप्रमाणे समिती गठित करण्यात येत आहे:-');
  assert.equal(cleanPoint('मान्यतेने निर्गमित करण्यात येत आहे. ३.'), 'मान्यतेने निर्गमित करण्यात येत आहे.');
});

test('facts: amounts in लक्ष keep their unit', () => {
  assert.deepEqual(extractFacts('प्रत्येकी रु.१५.०० लक्ष इतके पारितोषिक'), ['रु.१५.०० लक्ष']);
});
