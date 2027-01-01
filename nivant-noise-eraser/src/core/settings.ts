import type { CleanSettings } from '../../modules/nivant-audio/src/types';

export const STRENGTH = { min: 0, max: 100 };
export const BOOST = { min: 0, max: 12 };

export const DEFAULT_SETTINGS: CleanSettings = {
  enabled: true,
  strength: 80,
  voiceBoostDb: 0,
  playModel: 'better',
  saveModel: 'auto',
};

export const PLAY_MODELS: CleanSettings['playModel'][] = ['better', 'fast'];
export const SAVE_MODELS: CleanSettings['saveModel'][] = ['auto', 'better', 'fast'];

export type PresetId = 'light' | 'balanced' | 'voiceOnly';

export const PRESETS: { id: PresetId; strength: number; voiceBoostDb: number }[] = [
  { id: 'light', strength: 50, voiceBoostDb: 0 },
  { id: 'balanced', strength: 80, voiceBoostDb: 0 },
  { id: 'voiceOnly', strength: 100, voiceBoostDb: 3 },
];

function whole(value: unknown, range: { min: number; max: number }, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(range.max, Math.max(range.min, Math.round(value)));
}

/** Makes settings from anything, such as what an older version stored. */
export function clampSettings(value: unknown): CleanSettings {
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  return {
    enabled: typeof v.enabled === 'boolean' ? v.enabled : DEFAULT_SETTINGS.enabled,
    strength: whole(v.strength, STRENGTH, DEFAULT_SETTINGS.strength),
    voiceBoostDb: whole(v.voiceBoostDb, BOOST, DEFAULT_SETTINGS.voiceBoostDb),
    playModel: PLAY_MODELS.find((m) => m === v.playModel) ?? DEFAULT_SETTINGS.playModel,
    saveModel: SAVE_MODELS.find((m) => m === v.saveModel) ?? DEFAULT_SETTINGS.saveModel,
  };
}

export type Lang = 'en' | 'mr';

export interface Prefs {
  lang: Lang;
  settings: CleanSettings;
}

export const DEFAULT_PREFS: Prefs = { lang: 'en', settings: DEFAULT_SETTINGS };

export function parsePrefs(raw: string | null): Prefs {
  if (!raw) return DEFAULT_PREFS;
  try {
    const v = JSON.parse(raw) as { lang?: unknown; settings?: unknown } | null;
    return { lang: v?.lang === 'mr' ? 'mr' : 'en', settings: clampSettings(v?.settings) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function presetOf(s: Pick<CleanSettings, 'strength' | 'voiceBoostDb'>): PresetId | null {
  return PRESETS.find((p) => p.strength === s.strength && p.voiceBoostDb === s.voiceBoostDb)?.id ?? null;
}
