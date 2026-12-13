import { toAsciiDigits } from './text';

/** "11-12-2026" or "११/१२/२०२६" to "2026-12-11". Returns null when it isn't a real date. */
export function parsePortalDate(s: string): string | null {
  const m = toAsciiDigits(s).match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (!m) return null;
  const [, d, mo, y] = m;
  const day = Number(d);
  const month = Number(mo);
  const date = new Date(Date.UTC(Number(y), month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_MR = ['जाने', 'फेब्रु', 'मार्च', 'एप्रि', 'मे', 'जून', 'जुलै', 'ऑग', 'सप्टें', 'ऑक्टो', 'नोव्हें', 'डिसें'];
const MR_DIGITS = '०१२३४५६७८९';

/** "2026-12-11" to "11 Dec 2026" or "११ डिसें २०२६". */
export function formatDate(iso: string, lang: 'en' | 'mr'): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  if (lang === 'en') return `${d} ${MONTHS_EN[m - 1]} ${y}`;
  const mr = (n: number) => String(n).replace(/\d/g, (c) => MR_DIGITS[Number(c)]);
  return `${mr(d)} ${MONTHS_MR[m - 1]} ${mr(y)}`;
}

/** Calendar date in India for a timestamp, as yyyy-mm-dd. */
export function istDate(at: Date): string {
  return new Date(at.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
}
