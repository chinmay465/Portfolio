import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type ViewStyle,
} from 'react-native';
import type { Playback, PlayerCommands, TrackInfo, Tracks } from '../../modules/nivant-audio';
import {
  CHAIN_MS,
  clampTime,
  clock,
  hasLanded,
  SKIP_MS,
  SPEEDS,
  TAP_MS,
  tapped,
  trackName,
  type Side,
  type Taps,
} from '../core/player';
import { FullscreenIcon, PauseIcon, PlayIcon, ReplayIcon, SkipIcon, TracksIcon } from './Icons';
import type { Strings } from './i18n';
import { SeekBar } from './SeekBar';
import { colors, TOUCH } from './theme';

const HIDE_MS = 3000;
/** Give up waiting for a seek to be reported, and show where playback really is. */
const PENDING_MS = 4000;

interface Props {
  s: Strings;
  player: RefObject<PlayerCommands | null>;
  playback: Playback;
  tracks: Tracks;
  full: boolean;
  /** Whether the full-screen button is on. */
  pressed: boolean;
  onFullscreen: () => void;
  error: string | null;
}

type Menu = 'speed' | 'tracks' | null;

// A double click must not select the time or the hint.
const noSelect = Platform.OS === 'web' ? ({ userSelect: 'none' } as object as ViewStyle) : null;

const quiet = (done: Promise<void> | undefined) => void done?.catch(() => {});

function useScreenReader() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    // Browsers can't tell, and react-native-web answers yes.
    if (Platform.OS === 'web') return;
    AccessibilityInfo.isScreenReaderEnabled()
      .then(setOn)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setOn);
    return () => sub.remove();
  }, []);
  return on;
}

function Round({ label, onPress, disabled, size = TOUCH, children }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  size?: number;
  children: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.round,
        { minWidth: size, height: size, borderRadius: size / 2 },
        size > TOUCH && styles.filled,
        pressed && styles.down,
        disabled && styles.off,
      ]}
    >
      {children}
    </Pressable>
  );
}

function Choice({ label, on, onPress, wide }: { label: string; on: boolean; onPress: () => void; wide?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      aria-checked={on}
      style={[styles.choice, wide ? styles.row : styles.cell, on && styles.chosen]}
    >
      {wide && <View style={[styles.dot, on && styles.dotOn]} />}
      <Text style={[styles.choiceText, wide && styles.rowText, on && styles.chosenText]} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

export function PlayerControls({ s, player, playback, tracks, full, pressed, onFullscreen, error }: Props) {
  const p = s.player;
  const { playing, buffering, ended, durationMs, seekable, speed } = playback;
  const canSeek = seekable && durationMs > 0;

  const [shown, setShown] = useState(true);
  const [menu, setMenu] = useState<Menu>(null);
  const [dragMs, setDragMs] = useState<number | null>(null);
  // Where we asked to go, until playback says it is there.
  const [pending, setPending] = useState<number | null>(null);
  const [hint, setHint] = useState<Taps | null>(null);
  // Bumped by every use of a control, to restart the hiding clock.
  const [used, setUsed] = useState(0);
  const screenReader = useScreenReader();

  const still = !playing || ended;
  const [wasStill, setWasStill] = useState(still);
  if (still !== wasStill) {
    setWasStill(still);
    if (still) setShown(true);
  }
  if (pending != null && hasLanded(pending, playback.positionMs)) setPending(null);
  const position = pending ?? playback.positionMs;

  const dragging = dragMs != null;
  const visible = shown || dragging || menu != null;

  useEffect(() => {
    if (!shown || still || dragging || menu || screenReader) return;
    const t = setTimeout(() => setShown(false), HIDE_MS);
    return () => clearTimeout(t);
  }, [shown, still, dragging, menu, screenReader, used]);

  useEffect(() => {
    if (pending == null) return;
    const t = setTimeout(() => setPending(null), PENDING_MS);
    return () => clearTimeout(t);
  }, [pending]);

  useEffect(() => {
    if (!hint) return;
    const t = setTimeout(() => setHint(null), CHAIN_MS);
    return () => clearTimeout(t);
  }, [hint]);

  useEffect(() => {
    if (!menu) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setMenu(null);
      return true;
    });
    return () => sub.remove();
  }, [menu]);

  const touch = () => setUsed((n) => n + 1);

  const seek = (ms: number) => {
    if (!canSeek) return;
    const target = clampTime(ms, durationMs);
    setPending(target);
    quiet(player.current?.seekTo(target));
    touch();
  };

  const skip = (side: Side) => seek(position + side * SKIP_MS);

  const toggle = () => {
    if (ended) {
      if (canSeek) seek(0);
      quiet(player.current?.play());
    } else if (playing) quiet(player.current?.pause());
    else quiet(player.current?.play());
    touch();
  };

  const taps = useRef<Taps | null>(null);
  const single = useRef<ReturnType<typeof setTimeout>>(undefined);
  const width = useRef(0);
  useEffect(() => () => clearTimeout(single.current), []);

  const tap = (e: GestureResponderEvent) => {
    clearTimeout(single.current);
    const side: Side = e.nativeEvent.locationX < width.current / 2 ? -1 : 1;
    const next = tapped(taps.current, side, Date.now(), position, durationMs);
    taps.current = next;
    if (next.skips && canSeek) {
      setHint(next);
      seek(next.to);
    } else {
      single.current = setTimeout(() => setShown((v) => !v), TAP_MS);
    }
  };

  // Space and the arrows work wherever the page's focus isn't using them itself.
  const keyDown = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keyDown.current = (e) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const at = e.target as Element | null;
      // A click leaves the focus on the video itself, which has no use for the keys.
      const onVideo = at?.getAttribute('data-testid') === 'video-touch';
      if (e.key === 'Enter' && onVideo) setShown((v) => !v);
      else if (e.key === ' ') {
        if (!onVideo && at?.closest('button, input, [role="button"], [role="radio"]')) return;
        toggle();
      } else if (e.key === 'ArrowLeft') skip(-1);
      else if (e.key === 'ArrowRight') skip(1);
      else return;
      e.preventDefault();
      if (e.key !== 'Enter') setShown(true);
    };
  });
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const listen = (e: KeyboardEvent) => keyDown.current(e);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  const hasTracks = tracks.audio.length >= 2 || tracks.subtitles.length > 0;
  const name = (t: TrackInfo) => trackName(t, p.languages, p.track);
  const pick = (action: () => Promise<void> | undefined) => () => {
    quiet(action());
    setMenu(null);
  };

  const fullButton = (
    <Round label={pressed ? p.exitFullscreen : p.fullscreen} onPress={onFullscreen}>
      <FullscreenIcon exit={pressed} />
    </Round>
  );

  if (error) {
    return (
      <View style={[styles.fill, styles.failed]}>
        <Text style={styles.error}>{error}</Text>
        {(full || pressed) && <View style={styles.corner}>{fullButton}</View>}
      </View>
    );
  }

  return (
    <View style={[styles.fill, noSelect]}>
      <View
        style={styles.fill}
        testID="video-touch"
        onLayout={(e) => (width.current = e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="button"
        accessibilityLabel={visible ? p.hideControls : p.showControls}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={() => setShown((v) => !v)}
        onStartShouldSetResponder={() => true}
        onResponderRelease={tap}
      />

      {visible && <View style={[styles.fill, styles.scrim]} />}

      {hint && (
        <View style={[styles.hintBox, hint.side < 0 ? styles.hintLeft : styles.hintRight]}>
          <Text style={styles.hint} accessibilityLiveRegion="polite">
            {`${hint.side < 0 ? '-' : '+'}${(hint.skips * SKIP_MS) / 1000} s`}
          </Text>
        </View>
      )}

      {!visible && buffering && (
        <View style={[styles.fill, styles.middle]}>
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      )}

      {visible && !menu && (
        <>
          <View style={[styles.top, full && styles.topFull]}>
            <Round label={`${p.speed} ${speed}x`} onPress={() => setMenu('speed')}>
              <Text style={styles.speed}>{speed}x</Text>
            </Round>
            {hasTracks && (
              <Round label={p.tracks} onPress={() => setMenu('tracks')}>
                <TracksIcon />
              </Round>
            )}
          </View>

          <View style={[styles.fill, styles.middle, styles.centre]}>
            {!dragging && (
              <>
                <Round label={p.back10} onPress={() => skip(-1)} disabled={!canSeek} size={56}>
                  <SkipIcon back />
                </Round>
                <Round label={ended ? p.replay : playing ? p.pause : p.play} onPress={toggle} size={64}>
                  {buffering ? (
                    <ActivityIndicator size="large" color="#FFFFFF" />
                  ) : ended ? (
                    <ReplayIcon />
                  ) : playing ? (
                    <PauseIcon />
                  ) : (
                    <PlayIcon />
                  )}
                </Round>
                <Round label={p.forward10} onPress={() => skip(1)} disabled={!canSeek} size={56}>
                  <SkipIcon back={false} />
                </Round>
              </>
            )}
          </View>

          <View style={[styles.bottom, full && styles.bottomFull]}>
            <View style={styles.timeRow}>
              <View style={styles.times}>
                <Text style={styles.time} testID="time">
                  {clock(dragMs ?? position)} / {clock(durationMs)}
                </Text>
                {!seekable && <Text style={styles.reason}>{p.cantSeek}</Text>}
              </View>
              {fullButton}
            </View>
            <SeekBar
              positionMs={position}
              durationMs={durationMs}
              dragMs={dragMs}
              disabled={!canSeek}
              label={p.seek}
              actionLabels={{ increase: p.forward10, decrease: p.back10 }}
              onDrag={setDragMs}
              onSeek={seek}
            />
          </View>
        </>
      )}

      {menu && (
        <>
          <Pressable style={styles.fill} onPress={() => setMenu(null)} accessibilityRole="button" accessibilityLabel={p.closeMenu} />
          <View style={[styles.fill, styles.menuSpace]}>
            <View style={styles.menu}>
              <ScrollView style={styles.scroll} contentContainerStyle={styles.menuBody}>
                {menu === 'speed' ? (
                  <View accessibilityRole="radiogroup" accessibilityLabel={p.speed}>
                    <Text style={styles.heading}>{p.speed}</Text>
                    <View style={styles.grid}>
                      {SPEEDS.map((v) => (
                        <Choice
                          key={v}
                          label={`${v}x`}
                          on={speed === v}
                          onPress={pick(() => player.current?.setSpeed(v))}
                        />
                      ))}
                    </View>
                  </View>
                ) : (
                  <>
                    {tracks.audio.length > 0 && (
                      <View accessibilityRole="radiogroup" accessibilityLabel={p.audio}>
                        <Text style={styles.heading}>{p.audio}</Text>
                        {tracks.audio.map((t) => (
                          <Choice
                            key={t.index}
                            wide
                            label={name(t)}
                            on={t.selected}
                            onPress={pick(() => player.current?.selectAudio(t.index))}
                          />
                        ))}
                      </View>
                    )}
                    {tracks.subtitles.length > 0 && (
                      <View accessibilityRole="radiogroup" accessibilityLabel={p.subtitles}>
                        <Text style={styles.heading}>{p.subtitles}</Text>
                        <Choice
                          wide
                          label={p.off}
                          on={!tracks.subtitles.some((t) => t.selected)}
                          onPress={pick(() => player.current?.selectSubtitle(null))}
                        />
                        {tracks.subtitles.map((t) => (
                          <Choice
                            key={t.index}
                            wide
                            label={name(t)}
                            on={t.selected}
                            onPress={pick(() => player.current?.selectSubtitle(t.index))}
                          />
                        ))}
                      </View>
                    )}
                  </>
                )}
              </ScrollView>
            </View>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  scrim: { backgroundColor: 'rgba(0,0,0,0.45)', pointerEvents: 'none' },
  middle: { alignItems: 'center', justifyContent: 'center', pointerEvents: 'box-none' },
  centre: { flexDirection: 'row', gap: 24 },
  top: { position: 'absolute', top: 2, right: 4, flexDirection: 'row', gap: 4 },
  topFull: { top: 12, right: 16 },
  bottom: { position: 'absolute', left: 8, right: 8, bottom: 0, pointerEvents: 'box-none' },
  bottomFull: { left: 20, right: 20, bottom: 12 },
  // The time sits low in this row, clear of the buttons in the middle.
  timeRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', pointerEvents: 'box-none' },
  times: { flex: 1, paddingLeft: 6, pointerEvents: 'none' },
  time: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  reason: { color: colors.warn, fontSize: 12 },
  round: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  filled: { backgroundColor: 'rgba(0,0,0,0.45)' },
  down: { backgroundColor: 'rgba(255,255,255,0.22)' },
  off: { opacity: 0.35 },
  speed: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  hintBox: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center', pointerEvents: 'none' },
  hintLeft: { left: 12 },
  hintRight: { right: 12 },
  hint: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    backgroundColor: 'rgba(0,0,0,0.75)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    overflow: 'hidden',
  },
  failed: { alignItems: 'center', justifyContent: 'center', padding: 16 },
  error: { color: colors.danger, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  corner: { position: 'absolute', right: 12, bottom: 12 },
  menuSpace: { padding: 4, alignItems: 'flex-end', pointerEvents: 'box-none' },
  menu: {
    width: 232,
    maxHeight: '100%',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    overflow: 'hidden',
  },
  scroll: { flexGrow: 0 },
  menuBody: { padding: 8 },
  heading: { color: colors.muted, fontSize: 13, fontWeight: '800', paddingHorizontal: 6, paddingVertical: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  choice: { minHeight: TOUCH, borderRadius: 8, alignItems: 'center' },
  cell: { width: 68, justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  row: { flexDirection: 'row', gap: 10, paddingHorizontal: 8, paddingVertical: 4 },
  chosen: { borderWidth: 2, borderColor: colors.accent },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: colors.muted },
  dotOn: { borderColor: colors.accent, backgroundColor: colors.accent },
  choiceText: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  rowText: { flex: 1 },
  chosenText: { color: colors.accent, fontWeight: '800' },
});
