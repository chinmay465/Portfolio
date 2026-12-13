import type { DayEntry, DayFile, FeedIndex, Gr } from './types';
import { MAX_TEXT_CHARS } from './types';
import { repairPdfText } from './text';

/** How many days of GRs the data branch keeps. */
export const KEEP_DAYS = 120;

/**
 * Adds newly found GRs to the stored days. Existing GRs keep their firstSeen and summary;
 * a GR whose title or date changed on the portal is updated in place. Days older than
 * KEEP_DAYS before `today` are dropped. Returns the new day files and index entries.
 */
export function mergeDays(existing: DayFile[], incoming: Gr[], today: string): { days: DayFile[]; added: number } {
  const byCode = new Map<string, Gr>();
  for (const day of existing) for (const gr of day.items) byCode.set(gr.code, gr);
  let added = 0;
  for (const gr of incoming) {
    const old = byCode.get(gr.code);
    if (!old) {
      added++;
      byCode.set(gr.code, gr);
    } else {
      byCode.set(gr.code, { ...old, title: gr.title, department: gr.department, date: gr.date, sizeKB: gr.sizeKB, pdfUrl: gr.pdfUrl });
    }
  }
  const cutoff = shiftDate(today, -KEEP_DAYS);
  const grouped = new Map<string, Gr[]>();
  for (const gr of byCode.values()) {
    if (gr.date < cutoff) continue;
    const list = grouped.get(gr.date) ?? [];
    list.push(gr);
    grouped.set(gr.date, list);
  }
  const days = [...grouped.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, items]) => ({ date, items: items.sort((a, b) => b.code.localeCompare(a.code)) }));
  return { days, added };
}

export function dayFileName(date: string): string {
  return `days/${date}.json`;
}

export function buildIndex(days: DayFile[], now: string, lastRun: FeedIndex['lastRun']): FeedIndex {
  const entries: DayEntry[] = days.map((d) => ({ date: d.date, count: d.items.length, file: dayFileName(d.date) }));
  return { version: 1, updatedAt: now, source: 'https://gr.maharashtra.gov.in/1145/Government-Resolutions', days: entries, lastRun };
}

export function shiftDate(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Text as stored: repaired and cut to MAX_TEXT_CHARS so day files stay small. */
export function storedText(raw: string): string | undefined {
  const t = repairPdfText(raw);
  return t.length >= 80 ? t.slice(0, MAX_TEXT_CHARS) : undefined;
}
