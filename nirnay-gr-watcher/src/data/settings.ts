import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AlertRules } from '../core/match';
import type { Gr } from '../core/types';
import type { Lang } from '../ui/i18n';

export interface Settings {
  lang: Lang;
  rules: AlertRules;
  /** Phone notifications for new matches (Android/iOS app only). */
  notify: boolean;
  /** firstSeen of the newest GR the person has seen on the Alerts tab. */
  alertsSeenUpTo: string;
  /** firstSeen of the newest GR a notification has been sent for. */
  notifiedUpTo: string;
}

export const DEFAULT_SETTINGS: Settings = {
  lang: 'mr',
  rules: { keywords: ['DA', 'बदली'], departments: [] },
  notify: false,
  alertsSeenUpTo: '',
  notifiedUpTo: '',
};

const SETTINGS_KEY = 'nirnay:settings';
const SAVED_KEY = 'nirnay:saved';

export async function loadSettings(): Promise<Settings> {
  const raw = await AsyncStorage.getItem(SETTINGS_KEY);
  if (!raw) return DEFAULT_SETTINGS;
  const parsed = JSON.parse(raw) as Partial<Settings>;
  return { ...DEFAULT_SETTINGS, ...parsed, rules: { ...DEFAULT_SETTINGS.rules, ...parsed.rules } };
}

export async function saveSettings(s: Settings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

/** Saved GRs are stored whole, so they stay after their day drops out of the feed. */
export async function loadSaved(): Promise<Gr[]> {
  const raw = await AsyncStorage.getItem(SAVED_KEY);
  return raw ? (JSON.parse(raw) as Gr[]) : [];
}

export async function saveSaved(list: Gr[]): Promise<void> {
  await AsyncStorage.setItem(SAVED_KEY, JSON.stringify(list));
}
