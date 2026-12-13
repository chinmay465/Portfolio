/** One government resolution (GR) as Nirnay stores it. Shared by the ingest job and the app. */
export type TextQuality = 'good' | 'noisy' | 'none';

export interface GrSummary {
  /** Up to three short lines taken from the order itself (the "शासन निर्णय" part when it can be found). */
  points: string[];
  /** Amounts, percentages and dates found in the text, e.g. "५५%" or "₹ 1,20,000". */
  facts: string[];
  /** Topic ids from TOPICS (topics.ts), e.g. "da", "transfer". */
  tags: string[];
  /** How readable the PDF's text layer was. Many GR PDFs come out with garbled conjuncts. */
  quality: TextQuality;
}

export interface Gr {
  /** The portal's 18-digit "सांकेतांक क्रमांक", unique per GR. */
  code: string;
  title: string;
  department: string;
  /** GR date as printed on the portal, ISO yyyy-mm-dd. */
  date: string;
  sizeKB: number | null;
  pdfUrl: string;
  /** When Nirnay first saw it on the portal (ISO timestamp). Alerts use this, not `date`. */
  firstSeen: string;
  summary: GrSummary;
  /** Normalised text of the PDF, cut to MAX_TEXT_CHARS. Absent when the PDF had no text layer. */
  text?: string;
}

export interface DayFile {
  date: string;
  items: Gr[];
}

export interface DayEntry {
  date: string;
  count: number;
  file: string;
}

export interface FeedIndex {
  version: 1;
  updatedAt: string;
  source: string;
  days: DayEntry[];
  lastRun?: {
    at: string;
    pages: number;
    rowsSeen: number;
    newItems: number;
    warnings: string[];
  };
}

export const MAX_TEXT_CHARS = 15000;
