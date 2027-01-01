import type { CleanSettings, MediaInfo } from '../../modules/nivant-audio/src/types';

export type SaveBlocker = 'no-audio' | 'unplayable' | 'original' | 'no-space';

/** The copy exists twice for a moment: in the cache and in the media library. Same sum as ExportService. */
export function spaceNeeded(sizeBytes: number): number {
  return 2 * sizeBytes + 200 * 1024 * 1024;
}

export function saveBlocker(info: MediaInfo, settings: CleanSettings): SaveBlocker | null {
  if (!info.audioMime) return 'no-audio';
  if (!info.audioPlayable) return 'unplayable';
  if (!settings.enabled) return 'original';
  if (info.sizeBytes != null && info.freeBytes < spaceNeeded(info.sizeBytes)) return 'no-space';
  return null;
}

/** Whether a URL that opened the app is a file to play. */
export function isOpenable(url: string | null | undefined, web = false): url is string {
  if (!url) return false;
  return (web ? /^(content:\/\/|blob:|file:)/i : /^content:\/\//i).test(url);
}
