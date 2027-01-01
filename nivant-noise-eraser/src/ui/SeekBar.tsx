import { useRef, useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  View,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type ViewStyle,
} from 'react-native';
import { clock, fractionOf, SKIP_MS, timeAt } from '../core/player';
import { colors, TOUCH } from './theme';

const HANDLE = 18;
const BUBBLE = 76;

interface Props {
  positionMs: number;
  durationMs: number;
  disabled: boolean;
  label: string;
  actionLabels: { increase: string; decrease: string };
  /** The time under the finger while it is down, null once it lifts. */
  onDrag: (ms: number | null) => void;
  onSeek: (ms: number) => void;
  dragMs: number | null;
}

const webTouch = Platform.OS === 'web' ? ({ touchAction: 'none', cursor: 'pointer' } as object as ViewStyle) : null;

export function SeekBar({ positionMs, durationMs, disabled, label, actionLabels, onDrag, onSeek, dragMs }: Props) {
  const [width, setWidth] = useState(0);
  const start = useRef({ pageX: 0, x: 0 });

  const under = (e: GestureResponderEvent) => {
    const s = start.current;
    return timeAt(s.x + e.nativeEvent.pageX - s.pageX, width, HANDLE, durationMs);
  };

  const grant = (e: GestureResponderEvent) => {
    start.current = { pageX: e.nativeEvent.pageX, x: e.nativeEvent.locationX };
    onDrag(under(e));
  };

  const release = (e: GestureResponderEvent) => {
    onSeek(under(e));
    onDrag(null);
  };

  const step = (by: number) => {
    if (!disabled) onSeek(positionMs + by);
  };

  const act = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === 'increment') step(SKIP_MS);
    if (e.nativeEvent.actionName === 'decrement') step(-SKIP_MS);
  };

  // Web only, and not in React Native's view types.
  const keys: object =
    Platform.OS === 'web'
      ? {
          onKeyDown: (e: { key: string; preventDefault: () => void }) => {
            const by: Record<string, number> = {
              ArrowLeft: -SKIP_MS,
              ArrowDown: -SKIP_MS,
              ArrowRight: SKIP_MS,
              ArrowUp: SKIP_MS,
            };
            if (!(e.key in by)) return;
            e.preventDefault();
            step(by[e.key]);
          },
        }
      : {};

  const shown = dragMs ?? positionMs;
  const left = fractionOf(shown, durationMs) * Math.max(0, width - HANDLE);
  const seconds = Math.floor(shown / 1000);
  const total = Math.floor(durationMs / 1000);
  const text = `${clock(shown)} / ${clock(durationMs)}`;

  return (
    <View
      {...keys}
      style={[styles.hit, webTouch]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      focusable={!disabled}
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      aria-disabled={disabled}
      accessibilityValue={{ min: 0, max: total, now: seconds, text }}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={seconds}
      aria-valuetext={text}
      accessibilityActions={[
        { name: 'increment', label: actionLabels.increase },
        { name: 'decrement', label: actionLabels.decrease },
      ]}
      onAccessibilityAction={act}
      onStartShouldSetResponder={() => !disabled}
      onResponderGrant={grant}
      onResponderMove={(e) => onDrag(under(e))}
      onResponderRelease={release}
      onResponderTerminate={() => onDrag(null)}
      onResponderTerminationRequest={() => false}
    >
      {/* Touches land on the outer view, so locationX is measured from its left edge. */}
      <View style={styles.inner}>
        <View style={styles.track}>
          {!disabled && <View style={[styles.fill, { width: left + HANDLE / 2 }]} />}
        </View>
        {!disabled && <View style={[styles.handle, dragMs != null && styles.held, { left }]} />}
        {dragMs != null && (
          <View
            style={[styles.bubble, { left: Math.min(Math.max(0, left + HANDLE / 2 - BUBBLE / 2), width - BUBBLE) }]}
          >
            <Text style={styles.bubbleText} testID="bubble">
              {clock(dragMs)}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hit: { height: TOUCH },
  inner: { flex: 1, justifyContent: 'center', pointerEvents: 'none' },
  track: {
    height: 5,
    marginHorizontal: HANDLE / 2 - 3,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.4)',
    overflow: 'hidden',
  },
  fill: { height: 5, backgroundColor: colors.accent },
  handle: {
    position: 'absolute',
    top: (TOUCH - HANDLE) / 2,
    width: HANDLE,
    height: HANDLE,
    borderRadius: HANDLE / 2,
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  held: { transform: [{ scale: 1.35 }] },
  bubble: {
    position: 'absolute',
    bottom: TOUCH,
    width: BUBBLE,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.85)',
    alignItems: 'center',
  },
  bubbleText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
