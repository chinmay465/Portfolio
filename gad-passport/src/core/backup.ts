import { b64urlDecode, b64urlEncode } from './friendCode';
import type { Friend, Stamp } from './types';

// A backup code holds everything a passport keeps: name, stamps and friends.
// Format: GPB1.<JSON, base64url UTF-8>. It is meant to be copied to a safe place (a chat with
// yourself, notes) and pasted back after clearing the browser or on a new phone.

export interface BackupData {
  name: string;
  stamps: Stamp[];
  friends: Friend[];
}

const PREFIX = 'GPB1.';

export function encodeBackup(d: BackupData): string {
  return PREFIX + b64urlEncode(JSON.stringify({ name: d.name, stamps: d.stamps, friends: d.friends }));
}

const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isStr = (x: unknown): x is string => typeof x === 'string';

function cleanStamp(x: unknown): Stamp | null {
  const s = x as Partial<Stamp> | null;
  if (!s || !isStr(s.fortId) || !isStr(s.at) || Number.isNaN(Date.parse(s.at)) || !isNum(s.lat) || !isNum(s.lng)) {
    return null;
  }
  return { fortId: s.fortId, at: s.at, lat: s.lat, lng: s.lng, accuracy: isNum(s.accuracy) ? s.accuracy : null };
}

function cleanFriend(x: unknown): Friend | null {
  const f = x as Partial<Friend> | null;
  if (!f || !isStr(f.name) || !f.name.trim() || !Array.isArray(f.fortIds) || !isStr(f.asOf)) return null;
  return {
    name: f.name.trim().slice(0, 40),
    fortIds: f.fortIds.filter(isStr),
    asOf: f.asOf,
    addedAt: isStr(f.addedAt) ? f.addedAt : f.asOf,
  };
}

/** Reads a backup code from pasted text (spaces and line breaks ignored). Null if it isn't one. */
export function decodeBackup(text: string): BackupData | null {
  const t = text.replace(/\s+/g, '');
  const at = t.indexOf(PREFIX);
  if (at < 0) return null;
  try {
    const raw = JSON.parse(b64urlDecode(t.slice(at + PREFIX.length))) as Partial<BackupData>;
    if (!raw || typeof raw !== 'object') return null;
    return {
      name: isStr(raw.name) ? raw.name.slice(0, 40) : '',
      stamps: (Array.isArray(raw.stamps) ? raw.stamps : []).map(cleanStamp).filter((s): s is Stamp => !!s),
      friends: (Array.isArray(raw.friends) ? raw.friends : []).map(cleanFriend).filter((f): f is Friend => !!f),
    };
  } catch {
    return null;
  }
}

/**
 * Adds a backup to what the phone already has, losing nothing: for each fort the earlier stamp
 * stays, a friend keeps whichever passport is newer, and an empty name is filled in.
 */
export function mergeBackup(cur: BackupData, b: BackupData, knownFort: (id: string) => boolean): BackupData {
  const stamps = new Map(cur.stamps.map((s) => [s.fortId, s]));
  for (const s of b.stamps) {
    if (!knownFort(s.fortId)) continue;
    const have = stamps.get(s.fortId);
    if (!have || Date.parse(s.at) < Date.parse(have.at)) stamps.set(s.fortId, s);
  }
  const friends = new Map(cur.friends.map((f) => [f.name.trim().toLowerCase(), f]));
  for (const f of b.friends) {
    const key = f.name.trim().toLowerCase();
    const have = friends.get(key);
    if (!have || f.asOf > have.asOf) friends.set(key, f);
  }
  return { name: cur.name || b.name, stamps: [...stamps.values()], friends: [...friends.values()] };
}
