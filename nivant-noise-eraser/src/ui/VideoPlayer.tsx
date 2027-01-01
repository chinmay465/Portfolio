import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import {
  NivantPlayerView,
  type CleanSettings,
  type Playback,
  type PlayerCommands,
  type Tracks,
} from '../../modules/nivant-audio';
import type { Strings } from './i18n';
import { PlayerControls } from './PlayerControls';

export interface VideoPlayerHandle {
  pause(): void;
  /** The sound track being played, 0 if not known. */
  audioTrack(): number;
}

interface Props {
  ref?: Ref<VideoPlayerHandle>;
  s: Strings;
  source: string;
  settings: CleanSettings;
  style?: StyleProp<ViewStyle>;
  full: boolean;
  pressed: boolean;
  onFullscreen: () => void;
}

const NOTHING_YET: Playback = {
  playing: false,
  buffering: true,
  ended: false,
  positionMs: 0,
  durationMs: 0,
  seekable: true,
  speed: 1,
};

/** The video and its controls. Playback state stays here: it changes four times a second. */
export function VideoPlayer({ ref, s, source, settings, style, full, pressed, onFullscreen }: Props) {
  const player = useRef<PlayerCommands>(null);
  const [playback, setPlayback] = useState(NOTHING_YET);
  const [tracks, setTracks] = useState<Tracks>({ audio: [], subtitles: [] });
  const [broken, setBroken] = useState(false);

  useImperativeHandle(
    ref,
    () => ({
      pause: () => void player.current?.pause().catch(() => {}),
      audioTrack: () => tracks.audio.find((t) => t.selected)?.index ?? 0,
    }),
    [tracks],
  );

  return (
    <View style={style}>
      <NivantPlayerView
        ref={player}
        source={source}
        settings={settings}
        style={styles.video}
        onPlayback={(e) => setPlayback(e.nativeEvent)}
        onTracks={(e) => setTracks(e.nativeEvent)}
        onPlayerError={() => setBroken(true)}
      />
      <PlayerControls
        s={s}
        player={player}
        playback={playback}
        tracks={tracks}
        full={full}
        pressed={pressed}
        onFullscreen={onFullscreen}
        error={broken ? s.playError : null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  video: { width: '100%', height: '100%' },
});
