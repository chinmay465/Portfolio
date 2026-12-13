/** Text helpers for Marathi (Devanagari) GR titles and PDF text. */

const DEV_DIGITS = '०१२३४५६७८९';

/** Devanagari digits to ASCII digits. */
export function toAsciiDigits(s: string): string {
  return s.replace(/[०-९]/g, (d) => String(DEV_DIGITS.indexOf(d)));
}

/**
 * Repairs the two most common artefacts of GR PDF text layers: doubled vowel signs
 * ("कर्मचाऱ्याांच्या") and stray zero-width joiners, then collapses whitespace.
 */
export function repairPdfText(s: string): string {
  return s
    .replace(/[​-‍﻿]/g, '')
    .replace(/([ा-ौ])\1+/g, '$1')
    .replace(/ाां/g, 'ां')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Key used for search and alert matching: ASCII digits, lower-case Latin, no nukta or
 * zero-width characters, single spaces. Devanagari vowel signs are kept.
 */
export function searchKey(s: string): string {
  return toAsciiDigits(s.normalize('NFC'))
    .replace(/[​-‍﻿़]/g, '')
    .replace(/([ा-ौ])\1+/g, '$1')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}%]+/gu, ' ')
    .trim();
}

/** Department names carry a validity note, e.g. "सामान्य प्रशासन विभाग (२४ जून २०२६ पासून)". */
export function baseDepartment(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*$/, '').trim() || name.trim();
}

/** Share of letters that are Devanagari. Used to judge whether a PDF text layer is usable. */
export function devanagariShare(s: string): number {
  let dev = 0;
  let letters = 0;
  for (const ch of s) {
    if (/\p{L}|\p{M}/u.test(ch)) {
      letters++;
      if (ch >= 'ऀ' && ch <= 'ॿ') dev++;
    }
  }
  return letters === 0 ? 0 : dev / letters;
}

/** Cuts text at a word boundary and adds an ellipsis when it was longer than `max`. */
export function clip(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}
