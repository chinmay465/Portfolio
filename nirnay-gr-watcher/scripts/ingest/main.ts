/** Entry point for `npm run ingest`. Settings come from the environment (see README). */
import path from 'node:path';
import { ingest } from './run';

const env = process.env;
ingest({
  dataDir: path.resolve(env.DATA_DIR ?? 'feed'),
  maxPages: Number(env.MAX_PAGES ?? 15),
  maxNew: Number(env.MAX_NEW ?? 80),
  delayMs: Number(env.DELAY_MS ?? 1000),
})
  .then((r) => {
    console.log(`Done: ${r.pages} pages, ${r.rowsSeen} rows seen, ${r.newItems} new GRs.`);
    for (const w of r.warnings) console.log(`::warning::${w}`);
  })
  .catch((err: Error) => {
    console.error(`::error::${err.message}`);
    process.exit(1);
  });
