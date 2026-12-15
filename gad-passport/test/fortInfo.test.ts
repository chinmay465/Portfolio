import assert from 'node:assert/strict';
import { test } from 'node:test';
import { panoImageUrl, type Pano } from '../src/ui/panoHtml';
import { toBlocks } from '../src/data/fortInfo';
import { addPanos, buildInfo, trimText } from '../scripts/forts/build-info';

test('history is cut at a paragraph end and keeps no empty heading', () => {
  const text = ['Intro one.', '== History ==', 'A'.repeat(50), '== Later ==', 'B'.repeat(50)].join('\n');
  assert.equal(trimText(text, 70), ['Intro one.', '== History ==', 'A'.repeat(50)].join('\n'));
  assert.equal(trimText('x'.repeat(100), 10), 'x'.repeat(100), 'a long first paragraph is kept');
});

test('article text splits into sections', () => {
  assert.deepEqual(toBlocks('Intro\n== Hist ==\nOne\nTwo\n== Empty =='), [
    { paras: ['Intro'] },
    { heading: 'Hist', paras: ['One', 'Two'] },
  ]);
});

const pano = (file: string, width: number): Pano => ({
  file,
  width,
  height: width / 2,
  page: `https://commons.wikimedia.org/wiki/File:${file}`,
  original: `https://upload.wikimedia.org/wikipedia/commons/a/ab/${file}`,
  artist: 'X',
  license: 'CC BY-SA 4.0',
  licenseUrl: null,
});

test('360 photos load a 4000 px copy from Commons, or the original when smaller', () => {
  assert.equal(
    panoImageUrl(pano('Raigad_360.jpg', 8000)),
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Raigad_360.jpg/4000px-Raigad_360.jpg',
  );
  assert.equal(panoImageUrl(pano('Small.jpg', 3000)), pano('Small.jpg', 3000).original);
});

test('buildInfo keeps the largest six photos once each and drops empty forts', () => {
  const panos = [1, 2, 3, 4, 5, 6, 7].map((n) => pano(`p${n}.jpg`, 3000 + n * 100));
  const out = buildInfo({ a: { panos: [...panos, panos[0]] }, b: {} });
  assert.deepEqual(Object.keys(out), ['a']);
  assert.deepEqual(
    out.a.panos!.map((p) => p.file),
    ['p7.jpg', 'p6.jpg', 'p5.jpg', 'p4.jpg', 'p3.jpg', 'p2.jpg'],
  );
});

test('360° photos from the wider search join the fort, without duplicates', () => {
  const p = {
    file: 'Rajgad 360.jpg',
    width: 8000,
    height: 4000,
    page: 'https://commons.wikimedia.org/wiki/File:Rajgad_360.jpg',
    original: 'https://upload.wikimedia.org/x.jpg',
    artist: 'A',
    license: 'CC BY-SA 4.0',
    licenseUrl: null,
  };
  const raw = addPanos({ a: { en: { title: 'Rajgad', url: 'u', text: 'Text.' } } }, { a: [p, p], b: [p] });
  const out = buildInfo(raw);
  assert.equal(out.a.panos?.length, 1);
  assert.equal(out.a.en?.title, 'Rajgad');
  assert.equal(out.b.panos?.[0].file, 'Rajgad 360.jpg');
});

test('360° photo address drops tracking parameters before making the thumbnail address', () => {
  const p: Pano = {
    file: '360° view.jpg',
    width: 7168,
    height: 3584,
    page: 'https://commons.wikimedia.org/wiki/File:360%C2%B0_view.jpg',
    original: 'https://upload.wikimedia.org/wikipedia/commons/3/3c/360%C2%B0_view.jpg?utm_source=commons.wikimedia.org',
    artist: 'A',
    license: 'CC BY-SA 4.0',
    licenseUrl: null,
  };
  assert.equal(
    panoImageUrl(p, 4000),
    'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3c/360%C2%B0_view.jpg/4000px-360%C2%B0_view.jpg',
  );
});
