export type Lang = 'mr' | 'en';

/** Giri durg (on a hill), jal durg (in the sea) or bhuikot (on flat land). */
export type FortType = 'hill' | 'sea' | 'land';

export type LatLng = [lat: number, lng: number];

export interface Fort {
  /** Stable id: a Wikidata item (Q123) or an OpenStreetMap element (w123, r123, n123). */
  id: string;
  en: string;
  /** Marathi name, when Wikidata or OSM has one. */
  mr: string | null;
  /** District id (see District.id). */
  district: string;
  /** Highest point found inside the fort, where the stamp is aimed. */
  lat: number;
  lng: number;
  /** Ground height of that point in metres (SRTM), if known. */
  top: number | null;
  type: FortType;
  /** The fort's outline (OSM). A stamp is given anywhere inside it, plus a small margin. */
  zone: LatLng[] | null;
  /** For forts without an outline: how close to the point (metres) counts as being there. */
  radius: number;
  /** True when the only location is a Wikidata point, which can be a few hundred metres off. */
  approx: boolean;
  wiki?: { en?: string; mr?: string };
}

export interface District {
  id: string;
  en: string;
  mr: string;
}

export interface FortData {
  version: string;
  districts: District[];
  forts: Fort[];
}

/** One GPS reading, as the phone reports it. */
export interface Fix {
  lat: number;
  lng: number;
  /** Horizontal accuracy in metres (68% radius). */
  accuracy: number | null;
  /** Android sets this when the reading comes from a mock-location app. */
  mocked?: boolean;
  /** Milliseconds since the epoch. */
  at: number;
}

export interface Stamp {
  fortId: string;
  /** ISO time of the stamp. */
  at: string;
  lat: number;
  lng: number;
  accuracy: number | null;
}

export interface Friend {
  name: string;
  fortIds: string[];
  /** Day the friend made their code (YYYY-MM-DD). */
  asOf: string;
  addedAt: string;
}
