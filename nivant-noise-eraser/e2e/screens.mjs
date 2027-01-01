// End-to-end check of the web preview in a phone-sized Chromium: open a file, use the video
// controls, change the sound settings, save, read About, switch to Marathi. Saves a screenshot of each screen to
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

// The video controls. The pretend video is 1:52:00 and starts playing.
const DURATION = 6720;
const time = page.getByTestId('time');
const seconds = async () =>
  (await time.innerText()).split(' / ')[0].split(':').reduce((sum, n) => sum * 60 + Number(n), 0);
const near = async (from, to, what) => {
  const at = await seconds();
  assert.ok(at >= from && at <= to, `${what}: at ${at} s, wanted ${from}..${to}`);
};
const video = () => page.getByTestId('player').boundingBox();
const tapVideo = async (x, y = 0.3) => {
  const v = await video();
  await page.mouse.click(v.x + v.width * x, v.y + v.height * y);
};
const radio = (name) => page.getByRole('radio', { name, exact: true });
const seekBar = slider('Position in video');

await expectText('/ 1:52:00');
await shot('2-player');
await button('Pause').click();
const paused = await seconds();
await page.waitForTimeout(3500);
assert.equal(await seconds(), paused, 'moved while paused');
assert.ok(await seekBar.isVisible(), 'controls hid while paused');
await button('Play').click();
await button('Pause').click();

const bar = await seekBar.boundingBox();
assert.ok(bar.height >= 48, `seek bar is ${bar.height} high`);
const barY = bar.y + bar.height / 2;
await page.mouse.click(bar.x + bar.width / 2, barY);
await near(DURATION / 2 - 60, DURATION / 2 + 60, 'tap on the seek bar');
await page.mouse.move(bar.x + bar.width / 2, barY);
await page.mouse.down();
await page.mouse.move(bar.x + bar.width * 0.75, barY, { steps: 8 });
await page.getByTestId('bubble').waitFor();
await shot('3-dragging');
await near(DURATION * 0.72, DURATION * 0.78, 'while dragging');
await page.mouse.up();
await page.getByTestId('bubble').waitFor({ state: 'detached' });
await near(DURATION * 0.72, DURATION * 0.78, 'drag');

let from = await seconds();
await button('Forward 10 seconds').click();
await near(from + 10, from + 10, 'forward button');
await seekBar.press('ArrowLeft');
await near(from, from, 'arrow on the seek bar');

// Double tap, then one more tap, on the right half: 20 s; then the left half.
await page.waitForTimeout(800);
from = await seconds();
await tapVideo(0.9);
await tapVideo(0.9);
await expectText('+10 s');
await tapVideo(0.9);
await expectText('+20 s');
await shot('4-skip');
await near(from + 20, from + 20, 'double tap forward');
await page.waitForTimeout(800);
await tapVideo(0.1);
await tapVideo(0.1);
await expectText('-10 s');
await near(from + 10, from + 10, 'double tap back');
assert.ok(await seekBar.isVisible(), 'a double tap toggled the controls');

// A single tap hides and shows.
await page.waitForTimeout(800);
await tapVideo(0.5, 0.25);
await seekBar.waitFor({ state: 'detached' });
await page.waitForTimeout(400);
await tapVideo(0.5, 0.25);
await seekBar.waitFor();

await button('Speed 1x').click();
await shot('5-speed-menu');
await radio('1.5x').click();
await button('Speed 1.5x').click();
assert.equal(await radio('1.5x').getAttribute('aria-checked'), 'true');
await radio('1x').click();

await button('Audio and subtitles').click();
assert.equal(await radio('Hindi').getAttribute('aria-checked'), 'true');
assert.equal(await radio('Off').getAttribute('aria-checked'), 'true');
await shot('6-tracks-menu');
await radio('English').first().click();
await button('Audio and subtitles').click();
assert.equal(await radio('Hindi').getAttribute('aria-checked'), 'false');
await button('Close menu').click({ position: { x: 20, y: 120 } });

// Full screen keeps the same video, and the button brings the page back.
const setView = (width, height) => page.setViewportSize({ width, height });
await page.getByTestId('player').evaluate((el) => (el.dataset.same = 'yes'));
from = await seconds();
await setView(915, 412);
await button('Full screen').click();
await page.getByText('Noise removal').waitFor({ state: 'detached' });
const whole = await video();
assert.deepEqual([whole.width, whole.height], [915, 412]);
assert.equal(await page.getByTestId('player').getAttribute('data-same'), 'yes');
assert.equal(await seconds(), from);
await shot('7-fullscreen');
await button('Leave full screen').click();
await setView(412, 915);
await expectText('Noise removal');
assert.equal(await page.getByTestId('player').getAttribute('data-same'), 'yes');

// Playing, the controls go away by themselves; space pauses and brings them back.
await button('Play').click();
await seekBar.waitFor({ state: 'detached', timeout: 6000 });
await page.keyboard.press('Space');
await seekBar.waitFor();
await button('Play').waitFor();
// The same after a click on the video, which leaves the focus there.
await page.waitForTimeout(400);
await tapVideo(0.5, 0.25);
await seekBar.waitFor({ state: 'detached' });
await page.keyboard.press('Space');
await seekBar.waitFor();
await button('Pause').waitFor();
await page.keyboard.press('Space');
await button('Play').waitFor();
from = await seconds();
await page.keyboard.press('ArrowRight');
await near(from + 10, from + 10, 'right arrow');

// The end offers to play again.
const end = await seekBar.boundingBox();
await page.mouse.click(end.x + end.width - 1, end.y + end.height / 2);
await button('Play again').click();
await near(0, 3, 'replay');
await button('Pause').click();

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
await shot('8-slider');

await button('Voice only').click();
assert.equal(await valueOf('Noise removal'), 100);
assert.equal(await valueOf('Voice boost'), 3);
await expectText('+3 dB');

await page.getByRole('radio', { name: 'Original' }).click();
await expectText('Switch to Cleaned to save.');
assert.ok(await button('Save cleaned copy').isDisabled());
await button('Save cleaned copy').scrollIntoViewIfNeeded();
await shot('9-original');
await page.getByRole('radio', { name: 'Cleaned' }).click();

await page.getByRole('radio', { name: 'Cleaning when saving: Fast' }).click();
await expectText('Over ten times faster.');
await page.getByRole('radio', { name: 'Cleaning when saving: Fast' }).scrollIntoViewIfNeeded();
await shot('4b-models');
await button('Save cleaned copy').click();
await expectText('Working out the time left...');
await expectText('fastest with Nivant open and the screen on');
await expectText('min left');
await button('Cancel').scrollIntoViewIfNeeded();
await shot('10-saving');
await expectText('In the Movies/Nivant folder · took 2 min 41 s · Fast');
await expectText('Trek vlog (Nivant).mp4');
await button('Dismiss').scrollIntoViewIfNeeded();
await shot('11-done');
await button('Dismiss').click();

await button('‹ Back').click();
await button('About').click();
await expectText('How it works');
await expectText('DPDFNet by Ceva');
await shot('12-about');

await button('मराठी').click();
await expectText('हे कसे चालते');
await shot('13-about-marathi');
await button('‹ मागे').click();
await expectText('व्हिडिओ उघडा');
await shot('14-home-marathi');

// Language and settings survive a restart.
await page.reload();
await expectText('व्हिडिओ उघडा');
const again = page.waitForEvent('filechooser');
await button('व्हिडिओ उघडा').click();
await (await again).setFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer: Buffer.from('dummy') });
await expectText('Trek vlog.mkv');
assert.equal(await valueOf('गोंगाट कमी करा'), 100);
await button('थांबवा').click();
await shot('15-player-marathi');
await button('ऑडिओ आणि सबटायटल्स').click();
await expectText('हिंदी');
await shot('16-tracks-marathi');

await browser.close();
assert.deepEqual(outside, [], 'the app asked for something outside its own files');
if (errors.length) {
  console.error('Page errors:\n' + errors.join('\n'));
  process.exit(1);
}
console.log(`Screens saved to ${out}`);
