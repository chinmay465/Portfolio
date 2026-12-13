import { execFile } from 'node:child_process';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

/** Pages read by OCR. The order itself is almost always on the first two or three. */
export const OCR_PAGES = 4;

let available: boolean | undefined;

/** True when pdftoppm (poppler-utils) and tesseract with Marathi are installed. */
export async function ocrAvailable(): Promise<boolean> {
  if (available !== undefined) return available;
  try {
    await run('pdftoppm', ['-v']);
    const { stdout } = await run('tesseract', ['--list-langs']);
    available = /^mar$/m.test(stdout);
  } catch {
    available = false;
  }
  return available;
}

/**
 * Reads a GR by OCR: renders the first pages to images and runs Tesseract's Marathi model.
 * Most GR PDFs are typed in the Sakal Marathi font, whose text layer maps letters to the
 * wrong characters, so the printed page is the only reliable copy of the words.
 */
export async function ocrPdf(pdf: Uint8Array, pages = OCR_PAGES): Promise<string | null> {
  if (!(await ocrAvailable())) return null;
  const dir = await mkdtemp(join(tmpdir(), 'nirnay-ocr-'));
  try {
    const file = join(dir, 'gr.pdf');
    await writeFile(file, pdf);
    await run('pdftoppm', ['-r', '200', '-gray', '-f', '1', '-l', String(pages), '-png', file, join(dir, 'p')], {
      timeout: 120_000,
    });
    const images = (await readdir(dir)).filter((f) => f.endsWith('.png')).sort();
    const texts: string[] = [];
    for (const image of images) {
      const { stdout } = await run('tesseract', [join(dir, image), 'stdout', '-l', 'mar', '--psm', '6'], {
        timeout: 120_000,
        maxBuffer: 8 * 1024 * 1024,
      });
      texts.push(stdout.trim());
    }
    return texts.join('\n\n');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
