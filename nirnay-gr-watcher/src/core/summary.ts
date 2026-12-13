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
const ORDER_HEADING = /(?:^|\n)\s*(?:शासन|शासि)\s+(?:निर्णय|निर्मय|निणमय|परिपत्रक|पररपत्रक|शुद्धिपत्रक|पूरकपत्र|आदेश)\s*[:ः-]?\s*(?:\n|$)/;
const PREAMBLE_HEADING = /(?:^|\n)\s*(?:प्रस्तावना|प्रस्ताविक)\s*[:ः-]?\s*/;
// Boilerplate at the end of every GR ("सदर शासन निर्णय महाराष्ट्र शासनाच्या संकेतस्थळावर…"), also in garbled form.
const TAIL = /(?:सदर\s+शास\S*\s+\S+\s+महाराष्ट्र\s+शास|हा\s+शासन\s+(?:निर्णय|आदेश)\s+महाराष्ट्र\s+शासनाच्या|www\.maharashtra\.gov\.in|महाराष्ट्राचे\s+राज्यपाल\s+यांच्या\s+आदेशानुसार)/;

const MAX_POINTS = 3;
const MAX_POINT_CHARS = 220;

/** Judges a raw (unrepaired) PDF text layer. */
export function textQuality(text: string): TextQuality {
  const t = text.trim();
  if (t.length < 80) return 'none';
  if (devanagariShare(t) < 0.5) return 'noisy';
  // Broken text layers leave doubled vowel signs and "ि" where "न" should be.
  const doubled = (t.match(/([ा-ौ])\1/g) ?? []).length;
  const words = t.split(/\s+/).length;
  return doubled / words > 0.02 ? 'noisy' : 'good';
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
  /(?:₹|रु\.?|रुपये)\s*[0-9०-९][0-9०-९,.]*(?:\s*(?:कोटी|लाख|हजार))?(?:\s*\/-)?/g,
  /[0-9०-९][0-9०-९,.]*\s*(?:कोटी|लाख)\s*(?:रुपये|रु\.?)?/g,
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
        .slice(0, MAX_POINTS)
        .map((p) => clip(p, MAX_POINT_CHARS))
    : [];
  const facts = extractFacts(source ?? text);
  return { points, facts, tags, quality };
}
