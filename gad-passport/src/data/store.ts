import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Friend, Lang, Stamp } from '../core/types';

const KEY = 'gad-passport/v1';

export interface Saved {
  lang: Lang;
  name: string;
  stamps: Stamp[];
  friends: Friend[];
}

export const EMPTY: Saved = { lang: 'mr', name: '', stamps: [], friends: [] };

export async function load(): Promise<Saved> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const x = JSON.parse(raw) as Partial<Saved>;
    return {
      lang: x.lang === 'en' ? 'en' : 'mr',
      name: typeof x.name === 'string' ? x.name : '',
      stamps: Array.isArray(x.stamps) ? x.stamps : [],
      friends: Array.isArray(x.friends) ? x.friends : [],
    };
  } catch {
    return EMPTY;
  }
}

export async function save(s: Saved): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(s));
}
