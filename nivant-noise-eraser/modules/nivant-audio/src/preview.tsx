// Browser preview of the screens. Nothing here reads, plays or cleans a file.
import { useEffect, useImperativeHandle, useState, type ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ExportState, NivantAudioApi, NivantPlayerViewProps, Playback, Tracks } from './types';

const DEMO = 'Trek vlog';
const DURATION_MS = (60 + 52) * 60_000;
const TICK_MS = 250;
const STEP = 0.08;
/** What the pretend export claims the whole job takes. */
const JOB_SECONDS = 400;

let state: ExportState = { status: 'idle' };
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<(next: ExportState) => void>();

function set(next: ExportState) {
  state = next;
  listeners.forEach((l) => l(next));
}

function stop() {
  clearInterval(timer);
  timer = undefined;
}

export const NivantAudio: NivantAudioApi = {
  async inspect() {
    return {
      name: `${DEMO}.mkv`,
      sizeBytes: 1_400_000_000,
      durationMs: DURATION_MS,
      videoMime: 'video/avc',
      audioMime: 'audio/mp4a-latm',
      audioPlayable: true,
      freeBytes: 24_000_000_000,
    };
  },
  async startExport(_uri, name) {
    stop();
    let progress = 0;
    set({ status: 'running', name, progress, secondsLeft: null });
    timer = setInterval(() => {
      progress += STEP;
      if (progress < 1) {
        const secondsLeft = progress < 0.2 ? null : Math.round((1 - progress) * JOB_SECONDS);
        return set({ status: 'running', name, progress, secondsLeft });
      }
      stop();
      set({ status: 'done', name: `${DEMO} (Nivant).mp4`, uri: 'content://preview/1', folder: 'Movies/Nivant', seconds: 161, model: 'fast' });
    }, TICK_MS);
  },
  async cancelExport() {
    stop();
    set({ status: 'idle' });
  },
  getExportState: () => state,
  clearExport() {
    if (state.status !== 'running') set({ status: 'idle' });
  },
  async openSaved() {},
  async shareSaved() {},
  async setFullscreen() {},
  addListener(_event, listener) {
    listeners.add(listener);
    return { remove: () => void listeners.delete(listener) };
  },
};

const START: Playback = {
  playing: true,
  buffering: false,
  ended: false,
  positionMs: 0,
  durationMs: DURATION_MS,
  seekable: true,
  speed: 1,
};

const TRACKS: Tracks = {
  audio: [
    { index: 0, label: null, language: 'hi', selected: true },
    { index: 1, label: null, language: 'en', selected: false },
  ],
  subtitles: [{ index: 0, label: null, language: 'en', selected: false }],
};

function advance(p: Playback): Playback {
  const positionMs = Math.min(p.durationMs, p.positionMs + TICK_MS * p.speed);
  const ended = positionMs >= p.durationMs;
  return { ...p, positionMs, ended, playing: !ended };
}

export const NivantPlayerView: ComponentType<NivantPlayerViewProps> = ({ ref, style, onPlayback, onTracks }) => {
  const [playback, setPlayback] = useState(START);
  const [tracks, setTracks] = useState(TRACKS);

  useEffect(() => {
    if (!playback.playing) return;
    const t = setInterval(() => setPlayback(advance), TICK_MS);
    return () => clearInterval(t);
  }, [playback.playing]);

  useEffect(() => onPlayback?.({ nativeEvent: playback }), [playback, onPlayback]);
  useEffect(() => onTracks?.({ nativeEvent: tracks }), [tracks, onTracks]);

  useImperativeHandle(ref, () => {
    const patch = async (next: Partial<Playback>) => setPlayback((p) => ({ ...p, ...next }));
    return {
      play: () => patch({ playing: true }),
      pause: () => patch({ playing: false }),
      async seekTo(ms) {
        setPlayback((p) => {
          const positionMs = Math.min(p.durationMs, Math.max(0, ms));
          return { ...p, positionMs, ended: positionMs >= p.durationMs };
        });
      },
      setSpeed: (speed) => patch({ speed }),
      async selectAudio(index) {
        setTracks((t) => ({ ...t, audio: t.audio.map((a) => ({ ...a, selected: a.index === index })) }));
      },
      async selectSubtitle(index) {
        setTracks((t) => ({ ...t, subtitles: t.subtitles.map((a) => ({ ...a, selected: a.index === index })) }));
      },
    };
  }, []);

  return (
    <View style={[styles.poster, style]} testID="player">
      <View style={[styles.sun, { right: `${10 + ((playback.positionMs / 1000) % 60)}%` }]} />
      <View style={[styles.hill, styles.far]} />
      <View style={[styles.hill, styles.near]} />
    </View>
  );
};

const styles = StyleSheet.create({
  poster: { overflow: 'hidden', backgroundColor: '#000' },
  sun: { position: 'absolute', top: '18%', width: 34, height: 34, borderRadius: 17, backgroundColor: '#8A6D3B' },
  hill: { position: 'absolute', width: 420, height: 420, transform: [{ rotate: '45deg' }] },
  far: { left: -130, bottom: -370, backgroundColor: '#173039' },
  near: { right: -190, bottom: -360, backgroundColor: '#1F414B' },
});
