import { valueAt } from './slider';

export const SKIP_MS = 10_000;
/** A second tap this soon on the same half is a double tap; otherwise the first was a single one. */
export const TAP_MS = 250;
/** How long after a skip another tap still adds to it. */
export const CHAIN_MS = 700;
/** A position this close to where we asked to go means the seek has landed. */
export const LANDED_MS = 2000;

export const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

const two = (n: number) => String(n).padStart(2, '0');

/** 0:05, 12:40, 1:02:07. */
export function clock(ms: number): string {
  const total = Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = two(total % 60);
  return h ? `${h}:${two(m)}:${s}` : `${m}:${s}`;
}

export function clampTime(ms: number, durationMs: number): number {
  return Math.min(Math.max(0, durationMs), Math.max(0, ms));
}

export function fractionOf(ms: number, durationMs: number): number {
  return durationMs > 0 ? clampTime(ms, durationMs) / durationMs : 0;
}

/** The time under x, for a bar whose handle stays inside its width. */
export function timeAt(x: number, width: number, handle: number, durationMs: number): number {
  return valueAt(x, width, handle, { min: 0, max: Math.max(0, durationMs), step: 1 });
}

export function hasLanded(target: number, positionMs: number): boolean {
  return Math.abs(positionMs - target) <= LANDED_MS;
}

export type Side = -1 | 1;

export interface Taps {
  side: Side;
  at: number;
  /** 0 after a lone tap. */
  skips: number;
  from: number;
  to: number;
}

/** What a tap on one half adds up to. skips > 0 means go to `to`; 0 means it may be a single tap. */
export function tapped(prev: Taps | null, side: Side, now: number, positionMs: number, durationMs: number): Taps {
  if (!prev || prev.side !== side || now - prev.at > (prev.skips ? CHAIN_MS : TAP_MS)) {
    return { side, at: now, skips: 0, from: positionMs, to: positionMs };
  }
  const from = prev.skips ? prev.from : positionMs;
  const to = clampTime(from + side * (prev.skips + 1) * SKIP_MS, durationMs);
  // At either end there is nothing more to add.
  const skips = prev.skips && to === prev.to ? prev.skips : prev.skips + 1;
  return { side, at: now, skips, from, to };
}

// Media containers often use the three-letter codes.
const SHORT: Record<string, string> = {
  hin: 'hi',
  mar: 'mr',
  eng: 'en',
  tam: 'ta',
  tel: 'te',
  kan: 'kn',
  mal: 'ml',
  ben: 'bn',
  guj: 'gu',
  pan: 'pa',
  urd: 'ur',
  jpn: 'ja',
  kor: 'ko',
};

export function trackName(
  track: { index: number; label: string | null; language: string | null },
  languages: Record<string, string>,
  numbered: (n: number) => string,
): string {
  const label = track.label?.trim();
  if (label) return label;
  const code = track.language?.trim();
  // "und" is the containers' way of saying they don't know.
  if (!code || code.toLowerCase() === 'und') return numbered(track.index + 1);
  const base = code.toLowerCase().split(/[-_]/)[0];
  const key = SHORT[base] ?? base;
  return Object.hasOwn(languages, key) ? languages[key] : code;
}

export type TimeLeft = { kind: 'unknown' } | { kind: 'soon' } | { kind: 'about'; hours: number; minutes: number };

export function timeLeft(seconds: number | null): TimeLeft {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return { kind: 'unknown' };
  if (seconds < 60) return { kind: 'soon' };
  const total = Math.round(seconds / 60);
  return { kind: 'about', hours: Math.floor(total / 60), minutes: total % 60 };
}
