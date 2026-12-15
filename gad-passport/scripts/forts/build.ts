// Builds src/data/forts.json from scripts/forts/candidates.json (made by fetch.mjs).
//   npm run forts:build
import { readFileSync, writeFileSync } from 'node:fs';
import { merge, type Candidates } from './merge';

const here = new URL('.', import.meta.url).pathname;
const input = process.argv[2] ?? `${here}candidates.json`;
const output = process.argv[3] ?? `${here}../../src/data/forts.json`;

const c = JSON.parse(readFileSync(input, 'utf8')) as Candidates;
const data = merge(c);
writeFileSync(output, JSON.stringify(data, null, 0) + '\n');

const byType = { hill: 0, sea: 0, land: 0 };
for (const f of data.forts) byType[f.type]++;
console.log(
  `${data.forts.length} forts in ${data.districts.length} districts ` +
    `(${data.forts.filter((f) => f.zone).length} with an outline, ${data.forts.filter((f) => f.approx).length} approximate; ` +
    `hill ${byType.hill}, sea ${byType.sea}, land ${byType.land}) -> ${output}`,
);
