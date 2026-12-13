import type { Gr } from './types';
import { baseDepartment, clip, searchKey } from './text';
import { TOPICS, containsPhrase } from './topics';

export interface AlertRules {
  /** Words or phrases, Marathi or English. "DA" also matches "महागाई भत्ता" and so on. */
  keywords: string[];
  /** Department names without their validity note (see baseDepartment). */
  departments: string[];
}

export interface AlertHit {
  gr: Gr;
  reasons: string[];
}

/** A keyword that names a topic ("DA", "transfer", "बदली") expands to all of that topic's phrases. */
export function expandKeyword(keyword: string): string[] {
  const key = searchKey(keyword);
  if (!key) return [];
  const topic = TOPICS.find(
    (t) => searchKey(t.en) === key || searchKey(t.mr) === key || t.id === key || t.phrases.some((p) => searchKey(p) === key),
  );
  const all = topic ? [key, ...topic.phrases.map(searchKey)] : [key];
  return [...new Set(all)];
}

function grKeys(gr: Gr) {
  return {
    title: searchKey(gr.title),
    body: searchKey(`${gr.summary.points.join(' ')} ${gr.text ?? ''}`),
  };
}

/** Why a GR matches the rules, or an empty list when it doesn't. */
export function alertReasons(gr: Gr, rules: AlertRules): string[] {
  const reasons: string[] = [];
  const keys = grKeys(gr);
  for (const kw of rules.keywords) {
    const variants = expandKeyword(kw);
    if (variants.some((v) => containsPhrase(keys.title, v) || containsPhrase(keys.body, v))) reasons.push(kw);
  }
  const dept = baseDepartment(gr.department);
  if (rules.departments.includes(dept)) reasons.push(dept);
  return reasons;
}

/** GRs that match the rules and were first seen after `since` (ISO), newest first. */
export function alertHits(items: Gr[], rules: AlertRules, since?: string): AlertHit[] {
  return items
    .filter((gr) => !since || gr.firstSeen > since)
    .map((gr) => ({ gr, reasons: alertReasons(gr, rules) }))
    .filter((h) => h.reasons.length > 0)
    .sort((a, b) => b.gr.firstSeen.localeCompare(a.gr.firstSeen) || b.gr.code.localeCompare(a.gr.code));
}

export interface SearchHit {
  gr: Gr;
  score: number;
  /** Where the words were found: a line of the summary or a stretch of PDF text, or null for title hits. */
  snippet: string | null;
}

/**
 * Every word of the query must appear somewhere in the GR (title, department, code, summary or
 * PDF text). Title matches rank first. English topic words ("DA", "pension") also find the
 * Marathi terms.
 */
export function search(items: Gr[], query: string, limit = 100): SearchHit[] {
  const words = searchKey(query).split(' ').filter(Boolean);
  if (words.length === 0) return [];
  const groups = words.map((w) => expandKeyword(w));
  const hits: SearchHit[] = [];
  for (const gr of items) {
    const title = searchKey(`${gr.title} ${gr.department} ${gr.code}`);
    const summary = searchKey(gr.summary.points.join(' '));
    const text = gr.text ? searchKey(gr.text) : '';
    let score = 0;
    let snippetFrom: { where: string; at: number } | null = null;
    let ok = true;
    for (const variants of groups) {
      const inTitle = variants.some((v) => containsPhrase(title, v));
      const inSummary = variants.some((v) => containsPhrase(summary, v));
      const textAt = variants.map((v) => (v ? ` ${text} `.indexOf(` ${v}`) : -1)).find((i) => i >= 0) ?? -1;
      if (!inTitle && !inSummary && textAt < 0) {
        ok = false;
        break;
      }
      score += inTitle ? 10 : inSummary ? 4 : 1;
      if (!inTitle && !snippetFrom) {
        if (inSummary) {
          const line = gr.summary.points.find((p) => variants.some((v) => containsPhrase(searchKey(p), v)));
          if (line) snippetFrom = { where: line, at: -1 };
        } else snippetFrom = { where: text, at: textAt };
      }
    }
    if (!ok) continue;
    let snippet: string | null = null;
    if (snippetFrom) {
      snippet =
        snippetFrom.at < 0
          ? clip(snippetFrom.where, 160)
          : `…${clip(snippetFrom.where.slice(Math.max(0, snippetFrom.at - 60)), 160)}`;
    }
    hits.push({ gr, score, snippet });
  }
  hits.sort((a, b) => b.score - a.score || b.gr.date.localeCompare(a.gr.date));
  return hits.slice(0, limit);
}
