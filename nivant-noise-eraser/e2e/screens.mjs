// End-to-end check of the web preview in a phone-sized Chromium: open a file, change the
// sound settings, save, read About, switch to Marathi. Saves a screenshot of each screen to
// e2e/screens/. Playback, noise removal and export are faked on the web, so the Android side
// is not covered here.
//
//   node e2e/screens.mjs http://localhost:4320
// Set CHROMIUM_PATH to use a Chromium other than the one Playwright downloaded.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://localhost:4320';
const out = new URL('./screens/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const outside = [];
page.on('request', (r) => {
  if (!r.url().startsWith(base) && !/^(data|blob):/.test(r.url())) outside.push(r.url());
});

async function shot(name) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}${name}.png` });
}
async function expectText(text) {
  await page.getByText(text, { exact: false }).first().waitFor({ timeout: 20_000 });
}
const button = (name) => page.getByRole('button', { name, exact: true });
const slider = (name) => page.getByRole('slider', { name });
const valueOf = async (name) => Number(await slider(name).getAttribute('aria-valuenow'));

await page.goto(base);
await expectText('Nivant');
await expectText('Works offline. Nothing leaves your phone.');
await expectText('Preview: noise removal runs in the Android app');
await shot('1-home');

const chooser = page.waitForEvent('filechooser');
await button('Open video').click();
await (await chooser).setFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer: Buffer.from('dummy') });
await expectText('Trek vlog.mkv');
await expectText('1h 52m · 1.4 GB');
assert.equal(await valueOf('Noise removal'), 80);
await shot('2-player');

// Tap, drag and keys on the slider.
const box = await slider('Noise removal').boundingBox();
const y = box.y + box.height / 2;
await page.mouse.click(box.x + box.width * 0.25, y);
const tapped = await valueOf('Noise removal');
assert.ok(tapped > 18 && tapped < 32, `tap gave ${tapped}`);
await page.mouse.move(box.x + box.width * 0.25, y);
await page.mouse.down();
await page.mouse.move(box.x + box.width * 0.65, y, { steps: 8 });
await page.mouse.up();
const dragged = await valueOf('Noise removal');
assert.ok(dragged > 58 && dragged < 72, `drag gave ${dragged}`);
await slider('Noise removal').press('ArrowRight');
assert.equal(await valueOf('Noise removal'), dragged + 1);
await shot('3-slider');

await button('Voice only').click();
assert.equal(await valueOf('Noise removal'), 100);
assert.equal(await valueOf('Voice boost'), 3);
await expectText('+3 dB');

await page.getByRole('radio', { name: 'Original' }).click();
await expectText('Switch to Cleaned to save.');
assert.ok(await button('Save cleaned copy').isDisabled());
await button('Save cleaned copy').scrollIntoViewIfNeeded();
await shot('4-original');
await page.getByRole('radio', { name: 'Cleaned' }).click();

await button('Save cleaned copy').click();
await expectText('You can leave the app or turn the screen off');
await button('Cancel').scrollIntoViewIfNeeded();
await shot('5-saving');
await expectText('In the Movies/Nivant folder');
await expectText('Trek vlog (Nivant).mp4');
await button('Dismiss').scrollIntoViewIfNeeded();
await shot('6-done');
await button('Dismiss').click();

await button('‹ Back').click();
await button('About').click();
await expectText('How it works');
await expectText('DPDFNet by Ceva');
await shot('7-about');

await button('मराठी').click();
await expectText('हे कसे चालते');
await shot('8-about-marathi');
await button('‹ मागे').click();
await expectText('व्हिडिओ उघडा');
await shot('9-home-marathi');

// Language and settings survive a restart.
await page.reload();
await expectText('व्हिडिओ उघडा');
const again = page.waitForEvent('filechooser');
await button('व्हिडिओ उघडा').click();
await (await again).setFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer: Buffer.from('dummy') });
await expectText('Trek vlog.mkv');
assert.equal(await valueOf('गोंगाट कमी करा'), 100);
await shot('10-player-marathi');

await browser.close();
assert.deepEqual(outside, [], 'the app asked for something outside its own files');
if (errors.length) {
  console.error('Page errors:\n' + errors.join('\n'));
  process.exit(1);
}
console.log(`Screens saved to ${out}`);
