// End-to-end check of the web build in a phone-sized Chromium with a faked GPS position.
// Stamps Sinhagad from its top, fails a check from Pune city, adds a friend from a link,
// opens the share card and switches to English. Then backs up and restores the stamps, goes
// offline, reloads and stamps Raigad with no network (service worker), and reads Raigad's history offline. Online again, opens Nagardhan's 360° photo. Saves a screenshot of each screen to
// e2e/screens/ (uploaded by CI). Real GPS on a phone at a fort is not covered here.
//
//   node e2e/screens.mjs http://localhost:4320
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://localhost:4320';
const out = new URL('./screens/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });

// Inside Sinhagad's OpenStreetMap outline, near its top.
const SINHAGAD = { latitude: 18.3663, longitude: 73.7553, accuracy: 8 };
// Shaniwar Wada, Pune: about 18 km from Sinhagad.
const PUNE = { latitude: 18.5195, longitude: 73.8553, accuracy: 8 };
// Raigad's mapped point, inside its outline.
const RAIGAD = { latitude: 18.2363, longitude: 73.4482, accuracy: 8 };
// "Asha" with Sinhagad and Raigad, made with encodePassport().
const FRIEND = 'GP1.QXNoYQ.9n.q1tz6w-q25q8j.elg1';

// Headless Chromium has no GPU; software WebGL lets the 360° viewer draw.
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  geolocation: SINHAGAD,
  permissions: ['geolocation', 'clipboard-read', 'clipboard-write'],
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

async function shot(name) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}${name}.png` });
}
async function expectText(text) {
  await page.getByText(text, { exact: false }).first().waitFor({ timeout: 20_000 });
}
const tab = (name) => page.getByRole('tab', { name }).click();

await page.goto(base);
await expectText('गड पासपोर्ट');
await expectText('नवा मावळा');
// The website invites installing it for offline use.
await expectText('ॲप म्हणून इन्स्टॉल करा');
await shot('1-passport-empty');

// Stamp from the top of Sinhagad.
await tab('शिक्का');
await page.getByRole('button', { name: 'माझे ठिकाण तपासा' }).click();
await expectText('सिंहगड');
await page.getByRole('button', { name: 'शिक्का मारा' }).click();
await expectText('शिक्का मिळाला!');
await shot('2-stamped-sinhagad');

// From Pune city there is no stamp.
await context.setGeolocation(PUNE);
await page.getByRole('button', { name: 'माझे ठिकाण तपासा' }).click();
await expectText('दूर आहात');
await shot('3-too-far');

// Passport shows the stamp and the new rank.
await tab('पासपोर्ट');
await expectText('मावळा');
await page.getByRole('textbox').fill('सिंह');
await expectText('सिंहगड');
await shot('4-passport-search');
await page.getByRole('textbox').fill('');

// Share card.
await page.getByText('कार्ड शेअर करा').first().click();
await expectText('मी 1 गड सर केले');
await shot('5-share-card');
await page.getByText('‹ मागे').first().click();

// Friend link: invite banner, add, leaderboard.
await page.goto(`${base}/?f=${FRIEND}`);
await expectText('Asha (2 गड)');
await shot('6-friend-invite');
await page.getByRole('button', { name: 'जोडा', exact: true }).first().click();
await tab('मित्र');
await page.getByLabel('तुमचे नाव').fill('चिन्मय');
await expectText('गुणतालिका');
await expectText('Asha');
await expectText('1 गड दोघांचेही');
await shot('7-friends');

// English.
await page.getByRole('button', { name: 'English' }).click();
await tab('Passport');
await expectText('forts climbed');
await shot('8-passport-english');

// Backup and restore: copy the code, clear all stamps, paste it back.
await page.getByRole('button', { name: 'About' }).click();
await page.getByRole('button', { name: 'Copy backup code' }).click();
await expectText('Code copied.');
const backup = await page.evaluate(() => navigator.clipboard.readText());
if (!backup.startsWith('GPB1.')) throw new Error(`Backup code looks wrong: ${backup.slice(0, 20)}`);
await page.getByText('Clear all stamps').click();
await page.getByRole('button', { name: 'Yes' }).click();
await page.getByLabel('Paste a backup code here').fill(backup);
await page.getByRole('button', { name: 'Restore' }).click();
await expectText('Stamps for 1 fort restored.');
await shot('9-backup-restored');
await page.getByText('‹ Back').first().click();

// Offline: the service worker keeps the app, so it reloads and stamps with no network.
const manifest = await page.request.get(`${base}/manifest.webmanifest`);
if (!manifest.ok()) throw new Error('manifest.webmanifest missing');
await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
await context.setOffline(true);
await page.reload();
await expectText('forts climbed');
await tab('Stamp');
await context.setGeolocation(RAIGAD);
await page.getByRole('button', { name: 'Check my location' }).click();
await expectText('Raigad');
await page.getByRole('button', { name: 'Stamp it' }).click();
await expectText('Stamped!');
await shot('10-offline-stamp');
// The fort's page has its history from Wikipedia, readable offline, and a 360° section.
await tab('Passport');
await page.getByRole('textbox').fill('Raigad');
await page.getByRole('button', { name: /^Raigad/ }).first().click();
await expectText('History and info');
await expectText('Mahad');
await expectText('Read more');
await expectText('360° views');
await expectText('See 360° in Google Street View');
await shot('11-fort-history-offline');
await page.getByText('‹ Back').first().click();
// A friend's link also opens offline.
await page.goto(`${base}/?f=${FRIEND}`);
await expectText('Asha');
await context.setOffline(false);

// Back online: Nagardhan's free 360° photo from Wikimedia Commons opens in the viewer.
await page.goto(base);
await tab('Passport');
await page.getByRole('textbox').fill('Nagardhan');
await page.getByRole('button', { name: /^Nagardhan/ }).first().click();
await expectText('360° views');
await page.getByText('360° photo 1').first().click();
const pano = page.frameLocator('iframe');
await pano.locator('.pnlm-render-container').waitFor({ timeout: 20_000 });
await pano.locator('.pnlm-load-box').waitFor({ state: 'hidden', timeout: 60_000 });
if (await pano.locator('.pnlm-error-msg').isVisible()) {
  await shot('12-pano-viewer-error');
  const msg = await pano.locator('.pnlm-error-msg').innerText();
  const gl = await pano.locator('body').evaluate(() => {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl') || c.getContext('experimental-webgl'));
  });
  const url = msg.match(/https:\S+?\.jpg/)?.[0];
  if (url) console.error(`HTTP ${(await page.request.get(url)).status()} for ${url}`);
  throw new Error(`360° viewer showed an error: "${msg}" (WebGL available: ${gl})`);
}
await page.waitForTimeout(1500);
await shot('12-pano-viewer');

await browser.close();
if (errors.length) {
  console.error('Page errors:\n' + errors.join('\n'));
  process.exit(1);
}
console.log(`Screens saved to ${out}`);
