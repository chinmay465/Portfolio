/** Text out of a GR PDF with pdf.js. Lines are rebuilt from the text items' y positions. */
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const MAX_PAGES = 12;

interface Item {
  str: string;
  transform: number[];
  hasEOL?: boolean;
}

export async function pdfText(data: Uint8Array): Promise<string> {
  const task = getDocument({ data, useSystemFonts: false, verbosity: 0 });
  const doc = await task.promise;
  try {
    const pages: string[] = [];
    for (let p = 1; p <= Math.min(doc.numPages, MAX_PAGES); p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      let lastY: number | null = null;
      let out = '';
      for (const raw of content.items) {
        const item = raw as Item;
        if (typeof item.str !== 'string') continue;
        const y = item.transform[5];
        // pdf.js already emits the spaces between words, so items on one line are joined as-is.
        if (lastY !== null && Math.abs(y - lastY) > 2 && !out.endsWith('\n')) out += '\n';
        out += item.str;
        if (item.hasEOL) out += '\n';
        lastY = y;
      }
      pages.push(out);
      page.cleanup();
    }
    return pages.join('\n');
  } finally {
    await task.destroy();
  }
}
