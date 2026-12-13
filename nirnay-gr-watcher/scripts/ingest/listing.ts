/**
 * Parser for the GR listing page at gr.maharashtra.gov.in/1145/Government-Resolutions.
 *
 * The page is a table with the columns क्रमांक | विभागाचे नाव | शीर्षक | सांकेतांक क्रमांक |
 * जी.आर. दिनांक | आकार (KB) | डाउनलोड, newest first, 10 rows a page. PDFs live at
 * /Site/Upload/Government%20Resolutions/Marathi/<code>.pdf. The parser finds columns by their
 * header text and falls back to that column order, so it doesn't depend on ids or classes.
 */
import { parse, type HTMLElement } from 'node-html-parser';
import { parsePortalDate } from '../../src/core/dates';
import { toAsciiDigits } from '../../src/core/text';

export interface ListingRow {
  code: string;
  title: string;
  department: string;
  date: string;
  sizeKB: number | null;
  pdfUrl: string;
}

export type NextPage =
  | { kind: 'get'; url: string }
  | { kind: 'postback'; action: string; fields: Record<string, string>; target: string; argument: string };

export interface ListingPage {
  rows: ListingRow[];
  next: NextPage | null;
}

type Column = 'department' | 'title' | 'code' | 'date' | 'size' | 'pdf';
const HEADER_MATCHERS: [Column, RegExp][] = [
  ['department', /विभाग|department/i],
  ['title', /शीर्षक|title/i],
  ['code', /सांकेतांक|code/i],
  ['date', /दिनांक|date/i],
  ['size', /आकार|size/i],
  ['pdf', /डाउनलोड|download/i],
];
// Column positions in the page as seen on 13 Dec 2026, used when no header row is found.
const DEFAULT_COLUMNS: Record<Column, number> = { department: 1, title: 2, code: 3, date: 4, size: 5, pdf: 6 };

const clean = (s: string) =>
  s
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function cellText(el: HTMLElement | undefined): string {
  return el ? clean(el.textContent) : '';
}

function columnsFrom(headerCells: HTMLElement[]): Record<Column, number> | null {
  const found: Partial<Record<Column, number>> = {};
  headerCells.forEach((cell, i) => {
    const text = cellText(cell);
    for (const [col, re] of HEADER_MATCHERS) {
      if (found[col] === undefined && re.test(text)) {
        found[col] = i;
        break;
      }
    }
  });
  return found.code !== undefined && found.title !== undefined ? { ...DEFAULT_COLUMNS, ...found } : null;
}

function absolute(href: string, base: string): string {
  return new URL(href.trim().replace(/ /g, '%20'), base).toString();
}

function parseNext(root: HTMLElement, baseUrl: string): NextPage | null {
  const link = root
    .querySelectorAll('a')
    .find((a) => /पुढ|^next|^›$|^>$|^»$/i.test(cellText(a)) && !/अंतिम|last|मागील|prev/i.test(cellText(a)));
  const href = link?.getAttribute('href');
  if (!href) return null;
  const postback = href.match(/__doPostBack\(\s*'([^']*)'\s*,\s*'([^']*)'\s*\)/);
  if (!postback) {
    if (/^javascript:/i.test(href) || href === '#') return null;
    return { kind: 'get', url: absolute(href, baseUrl) };
  }
  const form = link!.closest('form') ?? root.querySelector('form');
  if (!form) return null;
  const fields: Record<string, string> = {};
  for (const input of form.querySelectorAll('input')) {
    const name = input.getAttribute('name');
    const type = (input.getAttribute('type') ?? 'text').toLowerCase();
    if (!name || ['submit', 'image', 'button', 'reset', 'file'].includes(type)) continue;
    if ((type === 'checkbox' || type === 'radio') && input.getAttribute('checked') === undefined) continue;
    fields[name] = input.getAttribute('value') ?? '';
  }
  for (const select of form.querySelectorAll('select')) {
    const name = select.getAttribute('name');
    if (!name) continue;
    const options = select.querySelectorAll('option');
    const chosen = options.find((o) => o.getAttribute('selected') !== undefined) ?? options[0];
    fields[name] = chosen?.getAttribute('value') ?? cellText(chosen);
  }
  fields.__EVENTTARGET = postback[1];
  fields.__EVENTARGUMENT = postback[2];
  return {
    kind: 'postback',
    action: absolute(form.getAttribute('action') || baseUrl, baseUrl),
    fields,
    target: postback[1],
    argument: postback[2],
  };
}

export function parseListing(html: string, baseUrl: string): ListingPage {
  const root = parse(html);
  const rows: ListingRow[] = [];
  const seen = new Set<string>();
  for (const table of root.querySelectorAll('table')) {
    const trs = table.querySelectorAll('tr');
    let columns: Record<Column, number> | null = null;
    for (const tr of trs) {
      const ths = tr.querySelectorAll('th');
      const tds = tr.querySelectorAll('td');
      if (ths.length >= 4 || (!columns && tds.length >= 4 && tds.some((td) => /सांकेतांक/.test(cellText(td))))) {
        columns = columnsFrom(ths.length ? ths : tds) ?? columns;
        continue;
      }
      if (tds.length < 5) continue;
      const cols = columns ?? DEFAULT_COLUMNS;
      const code = toAsciiDigits(cellText(tds[cols.code])).replace(/\D/g, '');
      if (!/^\d{14,20}$/.test(code) || seen.has(code)) continue;
      const date = parsePortalDate(cellText(tds[cols.date]));
      if (!date) continue;
      const pdfHref =
        tr.querySelectorAll('a').map((a) => a.getAttribute('href') ?? '').find((h) => /\.pdf(\?|$)/i.test(h)) ?? '';
      const size = Number(toAsciiDigits(cellText(tds[cols.size])).replace(/[^\d.]/g, ''));
      seen.add(code);
      rows.push({
        code,
        title: cellText(tds[cols.title]),
        department: cellText(tds[cols.department]),
        date,
        sizeKB: Number.isFinite(size) && size > 0 ? size : null,
        pdfUrl: pdfHref
          ? absolute(pdfHref, baseUrl)
          : `https://gr.maharashtra.gov.in/Site/Upload/Government%20Resolutions/Marathi/${code}.pdf`,
      });
    }
  }
  return { rows, next: parseNext(root, baseUrl) };
}
