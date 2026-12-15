// A passport code carries a name and the forts stamped, so friends can compare without
// any server or account. It goes in a link (https://…/?f=CODE) or is pasted as text.
//
// Format: GP1.<name, base64url UTF-8>.<day>.<ids>.<check>
//   day   days since 2026-01-01, base36
//   ids   fort ids, each as its type letter (q, w, r, n) + number in base36, joined by "-"
//   check 4 base36 characters over the rest, to catch a cut-off or mistyped code
// There is no signature: a code can be made up by hand, so the leaderboard is for friends
// who trust each other, which is how it is presented.

const EPOCH = Date.UTC(2026, 0, 1);
const DAY = 86_400_000;

export interface Passport {
  name: string;
  fortIds: string[];
  /** YYYY-MM-DD */
  asOf: string;
}

export function b64urlEncode(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function b64urlDecode(s: string): string {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

function check(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h % 36 ** 4).toString(36).padStart(4, '0');
}

function packId(id: string): string {
  const m = /^([QWRN])(\d+)$/i.exec(id);
  if (!m) throw new Error(`bad fort id ${id}`);
  return m[1].toLowerCase() + Number(m[2]).toString(36);
}

function unpackId(s: string): string | null {
  const m = /^([qwrn])([0-9a-z]+)$/.exec(s);
  if (!m) return null;
  const n = parseInt(m[2], 36);
  return m[1] === 'q' ? `Q${n}` : `${m[1]}${n}`;
}

export const MAX_NAME = 30;

export function encodePassport(p: Passport): string {
  const day = Math.max(0, Math.round((Date.parse(`${p.asOf}T00:00:00Z`) - EPOCH) / DAY)).toString(36);
  const ids = [...new Set(p.fortIds)].sort().map(packId).join('-');
  const body = `GP1.${b64urlEncode(p.name.trim().slice(0, MAX_NAME))}.${day}.${ids}`;
  return `${body}.${check(body)}`;
}

/** Reads a code, or a link or message that contains one. Null if there is none or it is damaged. */
export function decodePassport(input: string): Passport | null {
  const m = /GP1\.[A-Za-z0-9_-]*\.[0-9a-z]+\.[0-9a-z-]*\.[0-9a-z]{4}/.exec(input.trim());
  if (!m) return null;
  const code = m[0];
  const body = code.slice(0, -5);
  if (check(body) !== code.slice(-4)) return null;
  const [, name64, day, ids] = body.split('.');
  let name: string;
  try {
    name = b64urlDecode(name64).trim();
  } catch {
    return null;
  }
  const fortIds = ids ? ids.split('-').map(unpackId) : [];
  if (fortIds.some((x) => x === null)) return null;
  const asOf = new Date(EPOCH + parseInt(day, 36) * DAY).toISOString().slice(0, 10);
  return { name: name || '?', fortIds: fortIds as string[], asOf };
}

export const WEB_URL = 'https://gad-passport.onrender.com';

export function passportLink(code: string): string {
  return `${WEB_URL}/?f=${code}`;
}
