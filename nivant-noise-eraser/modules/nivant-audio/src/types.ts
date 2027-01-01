import type { Ref } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

export interface CleanSettings {
  /** false plays and saves the original sound. */
  enabled: boolean;
  /** 0..100: how far everything that isn't voice is turned down. 100 mutes it. */
  strength: number;
  /** 0..12 dB added to the voice. */
  voiceBoostDb: number;
  /** What cleans the sound while playing. "fast" is rougher, and what a fast save sounds like. */
  playModel: 'better' | 'fast';
  /** What cleans a saved copy. "auto" is "better" when this phone would be done in a few minutes. */
  saveModel: 'auto' | 'better' | 'fast';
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
  /** Free space on the phone. Saving needs the file's size plus 200 MB. */
  freeBytes: number;
}

export type ExportErrorCode =
  | 'no-space'
  | 'no-audio'
  | 'unsupported'
  /** The picture's format can't be put in an MP4 as it is, and it is never re-encoded. */
  | 'picture'
  | 'unreadable'
  | 'timeout'
  | 'failed';

export type ExportState =
  | { status: 'idle' }
  /** progress is 0..1; secondsLeft is null until there is enough to go on. */
  | { status: 'running'; name: string; progress: number; secondsLeft: number | null }
  /** uri is the saved copy's content:// address; folder is e.g. "Movies/Nivant"; seconds is how long
      it took, and model which of the two cleaned it. */
  | { status: 'done'; name: string; uri: string; folder: string; seconds: number; model: 'better' | 'fast' }
  | { status: 'failed'; name: string; code: ExportErrorCode; detail: string };

export interface NivantAudioApi {
  inspect(uri: string): Promise<MediaInfo>;
  /** Goes on in a foreground service, so it survives the screen turning off. */
  /** audioTrack counts the file's sound tracks from 0. */
  startExport(uri: string, name: string, settings: CleanSettings, audioTrack: number): Promise<void>;
  cancelExport(): Promise<void>;
  getExportState(): ExportState;
  /** Forget a finished or failed export (back to idle). */
  clearExport(): void;
  /** Open or share a saved copy with other apps. */
  openSaved(uri: string): Promise<void>;
  shareSaved(uri: string): Promise<void>;
  /** true turns the screen to landscape and hides the system bars; false undoes both. */
  setFullscreen(on: boolean): Promise<void>;
  addListener(event: 'onExport', listener: (state: ExportState) => void): { remove(): void };
}

export interface Playback {
  /** True while it plays or is about to (buffering after a seek). */
  playing: boolean;
  buffering: boolean;
  ended: boolean;
  positionMs: number;
  /** 0 until known. */
  durationMs: number;
  /** False for the rare file that can only be played from the start. */
  seekable: boolean;
  speed: number;
}

export interface TrackInfo {
  /** Counts tracks of this kind from 0. */
  index: number;
  /** The file's own name for it, or null. */
  label: string | null;
  /** e.g. "hi", "en"; null when the file doesn't say. */
  language: string | null;
  selected: boolean;
}

export interface Tracks {
  audio: TrackInfo[];
  subtitles: TrackInfo[];
}

/** What a ref to NivantPlayerView can do. */
export interface PlayerCommands {
  play(): Promise<void>;
  pause(): Promise<void>;
  seekTo(positionMs: number): Promise<void>;
  /** 0.5 to 2. The pitch stays the same. */
  setSpeed(speed: number): Promise<void>;
  selectAudio(index: number): Promise<void>;
  /** null turns subtitles off. */
  selectSubtitle(index: number | null): Promise<void>;
}

/** Draws only the video and its subtitles. The controls are the app's own (src/ui/PlayerControls). */
export interface NivantPlayerViewProps {
  ref?: Ref<PlayerCommands>;
  source: string | null;
  settings: CleanSettings;
  style?: StyleProp<ViewStyle>;
  /** On every change, and about four times a second while playing. */
  onPlayback?: (event: { nativeEvent: Playback }) => void;
  onTracks?: (event: { nativeEvent: Tracks }) => void;
  onPlayerError?: (event: { nativeEvent: { code: string; detail: string } }) => void;
}
