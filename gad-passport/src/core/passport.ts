import type { District, Fort, FortType, Friend, Lang, Stamp } from './types';

/** Ranks by number of forts stamped, from the ranks of a Maratha fort's garrison. */
export const RANKS: { min: number; mr: string; en: string }[] = [
  { min: 0, mr: 'नवा मावळा', en: 'New Mavla' },
  { min: 1, mr: 'मावळा', en: 'Mavla' },
  { min: 5, mr: 'शिलेदार', en: 'Shiledar' },
  { min: 10, mr: 'हवालदार', en: 'Havaldar' },
  { min: 25, mr: 'किल्लेदार', en: 'Killedar' },
  { min: 50, mr: 'सरदार', en: 'Sardar' },
  { min: 100, mr: 'सरनोबत', en: 'Sarnobat' },
];

export function rankFor(count: number) {
  let r = RANKS[0];
  for (const x of RANKS) if (count >= x.min) r = x;
  const next = RANKS.find((x) => x.min > count) ?? null;
  return { rank: r, next, toNext: next ? next.min - count : 0 };
}

export function fortName(f: Fort, lang: Lang): string {
  return lang === 'mr' ? (f.mr ?? f.en) : f.en;
}

export function districtName(d: District, lang: Lang): string {
  return lang === 'mr' ? d.mr : d.en;
}

export interface DistrictProgress {
  district: District;
  forts: Fort[];
  stamped: number;
}

/** Districts with their forts (alphabetical by name in the chosen language), most stamped first. */
export function byDistrict(
  districts: District[],
  forts: Fort[],
  stamped: Set<string>,
  lang: Lang,
): DistrictProgress[] {
  const groups = new Map<string, Fort[]>();
  for (const f of forts) groups.set(f.district, [...(groups.get(f.district) ?? []), f]);
  const collator = new Intl.Collator(lang === 'mr' ? 'mr' : 'en');
  return districts
    .filter((d) => groups.has(d.id))
    .map((district) => {
      const list = groups.get(district.id)!.sort((a, b) => collator.compare(fortName(a, lang), fortName(b, lang)));
      return { district, forts: list, stamped: list.filter((f) => stamped.has(f.id)).length };
    })
    .sort(
      (a, b) =>
        b.stamped - a.stamped || collator.compare(districtName(a.district, lang), districtName(b.district, lang)),
    );
}

export function countByType(forts: Fort[], stamped: Set<string>): Record<FortType, number> {
  const out: Record<FortType, number> = { hill: 0, sea: 0, land: 0 };
  for (const f of forts) if (stamped.has(f.id)) out[f.type]++;
  return out;
}

/** Adds a stamp unless the fort is already stamped. Returns the same list when nothing changed. */
export function addStamp(stamps: Stamp[], s: Stamp): Stamp[] {
  return stamps.some((x) => x.fortId === s.fortId) ? stamps : [...stamps, s];
}

export interface Standing {
  name: string;
  count: number;
  me: boolean;
  asOf: string | null;
  /** Forts both you and this friend have. */
  shared: number;
}

/** Leaderboard of you and your friends, most forts first. Ties keep you above. */
export function leaderboard(myName: string, myIds: Set<string>, friends: Friend[]): Standing[] {
  const rows: Standing[] = [
    { name: myName, count: myIds.size, me: true, asOf: null, shared: myIds.size },
    ...friends.map((f) => ({
      name: f.name,
      count: new Set(f.fortIds).size,
      me: false,
      asOf: f.asOf,
      shared: f.fortIds.filter((id) => myIds.has(id)).length,
    })),
  ];
  return rows.sort((a, b) => b.count - a.count || Number(b.me) - Number(a.me) || a.name.localeCompare(b.name));
}

/** Adds or replaces a friend by name (a newer code from the same friend updates them). */
export function upsertFriend(friends: Friend[], f: Friend): Friend[] {
  const key = f.name.trim().toLowerCase();
  const rest = friends.filter((x) => x.name.trim().toLowerCase() !== key);
  return [...rest, f];
}
