// End-to-end check of the web build in a phone-sized Chromium with a faked GPS position.
// Stamps Sinhagad from its top, fails a check from Pune city, adds a friend from a link,
// opens the share card and switches to English. Saves a screenshot of each screen to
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
// "Asha" with Sinhagad and Raigad, made with encodePassport().
const FRIEND = 'GP1.QXNoYQ.9n.q1tz6w-q25q8j.elg1';

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  geolocation: SINHAGAD,
  permissions: ['geolocation'],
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

await browser.close();
if (errors.length) {
  console.error('Page errors:\n' + errors.join('\n'));
  process.exit(1);
}
console.log(`Screens saved to ${out}`);
