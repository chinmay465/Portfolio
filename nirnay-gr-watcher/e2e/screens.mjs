// End-to-end check of the web build against the sample feed, in a phone-sized Chromium.
// Saves a screenshot of each screen to e2e/screens/ (uploaded by CI).
//
//   node e2e/screens.mjs http://localhost:4310
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://localhost:4310';
const out = new URL('./screens/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

async function shot(name) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}${name}.png` });
}
async function expectText(text) {
  await page.getByText(text, { exact: false }).first().waitFor({ timeout: 15_000 });
}

await page.goto(base);
await expectText('महागाई भत्त्याच्या दरात सुधारणा');
await shot('1-feed');

// Topic filter
await page.getByRole('button', { name: 'बदली', exact: true }).first().click();
await expectText('शिक्षकांच्या आंतरजिल्हा बदलीबाबत');
await shot('2-feed-filtered');
await page.getByRole('button', { name: 'सर्व', exact: true }).first().click();

// Detail with summary
await page.getByText('महागाई भत्त्याच्या दरात सुधारणा').first().click();
await expectText('५८ टक्के');
await expectText('PDF उघडा');
await shot('3-detail');
await page.getByRole('button', { name: /जतन करा/ }).click();
await expectText('जतन केले');
await page.getByText('‹ मागे').click();

// Search in English finds Marathi
await page.getByRole('tab', { name: /शोध/ }).click();
await page.getByRole('textbox').fill('pension');
await page.getByRole('textbox').fill('DA');
await expectText('1 निकाल');
await shot('4-search');

// Alerts: default keywords DA and बदली
await page.getByRole('tab', { name: /सूचना/ }).click();
await expectText('जुळलेले निर्णय');
await expectText('शासकीय कर्मचाऱ्यांच्या बदल्यांचे');
await shot('5-alerts');

// Saved
await page.getByRole('tab', { name: /जतन/ }).click();
await expectText('महागाई भत्त्याच्या दरात सुधारणा');
await shot('6-saved');

// English UI
await page.getByRole('button', { name: 'Switch to English' }).click();
await page.getByRole('tab', { name: /Feed/ }).click();
await expectText('Topics');
await shot('7-feed-english');

await browser.close();
if (errors.length) {
  console.error('Page errors:\n' + errors.join('\n'));
  process.exit(1);
}
console.log(`Screens saved to ${out}`);
