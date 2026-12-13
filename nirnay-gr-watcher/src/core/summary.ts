import type { GrSummary, TextQuality } from './types';
import { clip, devanagariShare, repairPdfText, toAsciiDigits } from './text';
import { topicsFor } from './topics';

/**
 * A plain, rule-based summary of a GR. No AI service: GRs follow a fixed layout
 * (वाचा / प्रस्तावना / शासन निर्णय / signature), so the order itself is the part after the
 * "शासन निर्णय" heading. We take its first numbered points, plus the amounts,
 * percentages and dates in the text.
 */

// Heading of the operative part. Also "शासन परिपत्रक" (circular) and "शासन शुद्धिपत्रक" (corrigendum).
// It stands on its own line, unlike "शासन निर्णय क्रमांक" in the header block.
const ORDER_HEADING = /(?:^|\n)\s*(?:शासन|शासि|झासन)\s+(?:निर्णय|निर्मय|निणमय|परिपत्रक|पररपत्रक|शुद्धिपत्रक|पूरकपत्र|आदेश)\s*[:ः.\-–]*\s*(?:\n|$)/;
const PREAMBLE_HEADING = /(?:^|\n)\s*(?:प्रस्तावना|प्रस्ताविक)\s*[:ः.\-–]*\s*/;
// Boilerplate at the end of every GR ("सदर शासन निर्णय महाराष्ट्र शासनाच्या संकेतस्थळावर…"), also in garbled form.
const TAIL = /(?:सदर\s+\S+\s+\S+\s+महाराष्ट्र\s+शास|हा\s+शासन\s+(?:निर्णय|आदेश)\s+महाराष्ट्र\s+शासनाच्या|www\.maharashtra\.gov\.in|महाराष्ट्राचे\s+राज्यपाल\s+यांच्या\s+आदेशानुसार)/;

// Lines that are about the GR itself (where it is published, its code, its signature), not its content.
const BOILERPLATE = /अनौपचारी?क\s+संदर्भ|निर्गमित\s+करण्यात\s+येत|संगणक\s+संकेतांक|डिजी?टल\s+स्वाक्षरी|डिजिटल\s+स्वाक्षरी|वेबसाईटवर|संकेतस्थळावर|राज्यपाल\s+यांच्या\s+आदेशानुसार/;
// OCR reads English inside a Marathi page as symbol soup ("(58118॥260 1))9४।"); those tokens go.
const OCR_JUNK = /[॥$€\[\]{}<>|\\@#~^*_=+]|[A-Za-z][०-९]|[०-९][A-Za-z]|[0-9][०-९]|[०-९][0-9]|\)\)|"|\/\//;

/** Removes OCR noise tokens and a trailing table from a summary point. */
export function cleanPoint(point: string): string {
  const table = point.search(/\s(?:अ\.\s?क्र\.?|अनु\.\s?क्र\.?)\s/);
  const body = table > 40 ? point.slice(0, table) : point;
  return body
    .split(/\s+/)
    .filter((w) => !OCR_JUNK.test(w))
    .join(' ')
    .replace(/\(\s*[^)\u0900-\u097F]{0,12}\)/g, (m) => (/[A-Za-z]{3,}/.test(m) ? m : ''))
    .replace(/\s+([,.।:])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+[0-9०-९]{1,2}\.$/, '')
    .trim();
}

const MAX_POINTS = 3;
const MAX_POINT_CHARS = 220;

/** Judges a raw (unrepaired) PDF text layer. */
export function textQuality(text: string): TextQuality {
  const t = text.trim();
  if (t.length < 80) return 'none';
  if (devanagariShare(t) < 0.5) return 'noisy';
  return garbleRate(t) > 0.02 ? 'noisy' : 'good';
}

/**
 * Signs of a broken text layer, per word. Most GR PDFs use the Sakal Marathi font, whose
 * text layer maps letters to the wrong characters: a reph ("र्") with no consonant after it,
 * the vowel sign "ि" with no consonant before it, and doubled vowel signs ("ाां").
 * Clean Marathi has almost none of these.
 */
export function garbleRate(text: string): number {
  const words = text.split(/\s+/).filter(Boolean).length || 1;
  const reph = (text.match(/र्(?![क-ह])/g) ?? []).length;
  const loneI = (text.match(/(?<![क-ह़])ि/g) ?? []).length;
  const doubled = (text.match(/([ा-ौ])\1|ाां/g) ?? []).length;
  return (reph + loneI + doubled) / words;
}

/** Splits an order section into its numbered points, or into sentences when it isn't numbered. */
export function splitPoints(section: string): string[] {
  const flat = section.replace(/\s*\n\s*/g, ' ').trim();
  const numbered = flat
    .split(/(?:^|\s)(?:[0-9०-९]{1,2}|[अ-औ]|[a-z])\s*[.)]\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 15);
  if (numbered.length >= 2) return numbered;
  return flat
    .split(/(?<=[।.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 15);
}

const FACT_PATTERNS: RegExp[] = [
  // Percentages: "५५ टक्के", "55%"
  /[0-9०-९]{1,3}(?:[.,][0-9०-९]+)?\s*(?:%|टक्के|टक्का)/g,
  // Money: "रु. 1,20,000", "₹ 5 कोटी", "रुपये ५० लाख"
  /(?:₹|रु\.?|रुपये)\s*[0-9०-९][0-9०-९,.]*(?:\s*(?:कोटी|लाख|लक्ष|हजार))?(?:\s*\/-)?/g,
  /[0-9०-९][0-9०-९,.]*\s*(?:कोटी|लाख|लक्ष)\s*(?:रुपये|रु\.?)?/g,
  // Effective dates: "दिनांक १ जुलै, २०२६ पासून"
  /दि(?:नांक|\.)\s*[0-9०-९]{1,2}[^\n।]{0,25}?[0-9०-९]{4}\s*(?:पासून|रोजी|पर्यंत)/g,
];

export function extractFacts(text: string, max = 4): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const re of FACT_PATTERNS) {
    for (const m of text.matchAll(re)) {
      const fact = m[0].replace(/\s+/g, ' ').trim();
      const key = toAsciiDigits(fact).replace(/\s/g, '');
      // Skip repeats, and pieces of a fact already taken ("८६० कोटी" inside "रु. ८६० कोटी").
      if (seen.has(key) || [...seen].some((k) => k.includes(key))) continue;
      seen.add(key);
      out.push(fact);
      if (out.length >= max) return out;
    }
  }
  return out;
}

/** The operative part of the GR: after its "शासन निर्णय" heading, before the boilerplate tail. */
export function orderSection(text: string): string | null {
  const m = ORDER_HEADING.exec(text);
  if (!m) return null;
  let body = text.slice(m.index + m[0].length);
  const tail = TAIL.exec(body);
  if (tail) body = body.slice(0, tail.index);
  return body.trim() || null;
}

export function preambleSection(text: string): string | null {
  const m = PREAMBLE_HEADING.exec(text);
  if (!m) return null;
  let body = text.slice(m.index + m[0].length);
  const end = ORDER_HEADING.exec(body);
  if (end) body = body.slice(0, end.index);
  return body.trim() || null;
}

export function summarize(title: string, rawText: string): GrSummary {
  // Judge the raw text layer: the repair step hides the doubled vowel signs that give it away.
  const quality = textQuality(rawText);
  const text = repairPdfText(rawText);
  const tags = topicsFor(title, quality === 'none' ? '' : text);
  if (quality === 'none') return { points: [], facts: [], tags, quality };

  const source = orderSection(text) ?? preambleSection(text);
  const points = source
    ? splitPoints(source)
        .filter((p) => !BOILERPLATE.test(p))
        .map(cleanPoint)
        .filter((p) => p.length > 15)
        .slice(0, MAX_POINTS)
        .map((p) => clip(p, MAX_POINT_CHARS))
    : [];
  const facts = extractFacts(source ?? text);
  return { points, facts, tags, quality };
}
