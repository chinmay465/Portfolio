// Browser preview of the screens. Nothing here reads or cleans a file.
import type { ComponentType } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ExportState, NivantAudioApi, NivantPlayerViewProps } from './types';

const DEMO = 'Trek vlog';
const TICK_MS = 250;
const STEP = 0.08;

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
      durationMs: (60 + 52) * 60_000,
      videoMime: 'video/avc',
      audioMime: 'audio/mp4a-latm',
      audioPlayable: true,
      freeBytes: 24_000_000_000,
    };
  },
  async startExport(_uri, name) {
    stop();
    let progress = 0;
    set({ status: 'running', name, progress });
    timer = setInterval(() => {
      progress += STEP;
      if (progress < 1) return set({ status: 'running', name, progress });
      stop();
      set({ status: 'done', name: `${DEMO} (Nivant).mp4`, uri: 'content://preview/1', folder: 'Movies/Nivant' });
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
  addListener(_event, listener) {
    listeners.add(listener);
    return { remove: () => void listeners.delete(listener) };
  },
};

export const NivantPlayerView: ComponentType<NivantPlayerViewProps> = ({ style }) => (
  <View style={[styles.poster, style]} testID="player">
    <View style={styles.sun} />
    <View style={[styles.hill, styles.far]} />
    <View style={[styles.hill, styles.near]} />
    <View style={styles.play}>
      <Text style={styles.glyph}>▶</Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  poster: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#000' },
  sun: { position: 'absolute', top: '18%', right: '16%', width: 34, height: 34, borderRadius: 17, backgroundColor: '#8A6D3B' },
  hill: { position: 'absolute', width: 420, height: 420, transform: [{ rotate: '45deg' }] },
  far: { left: -130, bottom: -370, backgroundColor: '#173039' },
  near: { right: -190, bottom: -360, backgroundColor: '#1F414B' },
  play: { width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  glyph: { color: '#fff', fontSize: 24, marginLeft: 4 },
});
