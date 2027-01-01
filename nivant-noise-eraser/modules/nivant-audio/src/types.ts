import type { StyleProp, ViewStyle } from 'react-native';

export interface CleanSettings {
  /** false plays and saves the original sound. */
  enabled: boolean;
  /** 0..100: how far everything that isn't voice is turned down. 100 mutes it. */
  strength: number;
  /** 0..12 dB added to the voice. */
  voiceBoostDb: number;
}

export interface MediaInfo {
  name: string;
  /** null when the file's provider doesn't say. */
  sizeBytes: number | null;
  durationMs: number | null;
  /** e.g. "video/avc"; null when there is no such track. */
  videoMime: string | null;
  audioMime: string | null;
  /** Whether this phone can decode the sound. Without that there is nothing to clean. */
  audioPlayable: boolean;
  /** Free space on the phone. Saving needs twice the file's size plus 200 MB for a moment. */
  freeBytes: number;
}

export type ExportErrorCode =
  | 'no-space'
  | 'no-audio'
  | 'unsupported'
  | 'unreadable'
  | 'timeout'
  | 'failed';

export type ExportState =
  | { status: 'idle' }
  /** progress is 0..1. */
  | { status: 'running'; name: string; progress: number }
  /** uri is the saved copy's content:// address; folder is e.g. "Movies/Nivant". */
  | { status: 'done'; name: string; uri: string; folder: string }
  | { status: 'failed'; name: string; code: ExportErrorCode; detail: string };

export interface NivantAudioApi {
  inspect(uri: string): Promise<MediaInfo>;
  /** Goes on in a foreground service, so it survives the screen turning off. */
  startExport(uri: string, name: string, settings: CleanSettings): Promise<void>;
  cancelExport(): Promise<void>;
  getExportState(): ExportState;
  /** Forget a finished or failed export (back to idle). */
  clearExport(): void;
  /** Open or share a saved copy with other apps. */
  openSaved(uri: string): Promise<void>;
  shareSaved(uri: string): Promise<void>;
  addListener(event: 'onExport', listener: (state: ExportState) => void): { remove(): void };
}

export interface NivantPlayerViewProps {
  source: string | null;
  settings: CleanSettings;
  style?: StyleProp<ViewStyle>;
  onPlayerError?: (event: { nativeEvent: { code: string; detail: string } }) => void;
}
