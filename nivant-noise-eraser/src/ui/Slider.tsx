import { useRef, useState } from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type ViewStyle,
} from 'react-native';
import { snap, valueAt, type Range } from '../core/slider';
import { colors, TOUCH } from './theme';

const THUMB = 24;
const SLOP = 8;

interface Props extends Range {
  value: number;
  onChange: (value: number) => void;
  label: string;
  valueText: string;
  actionLabels: { increase: string; decrease: string };
  /** The parent should stop scrolling while this is true. */
  onDragging?: (dragging: boolean) => void;
}

// The browser keeps vertical swipes for scrolling and hands us the rest.
const webTouch = Platform.OS === 'web' ? ({ touchAction: 'pan-y', cursor: 'pointer' } as object as ViewStyle) : null;

export function Slider({ value, min, max, step, onChange, label, valueText, actionLabels, onDragging }: Props) {
  const [width, setWidth] = useState(0);
  const gesture = useRef({ pageX: 0, pageY: 0, x: 0, dragging: false });
  const range = { min, max, step };
  const keyStep = Math.max(step, (max - min) / 20);

  const set = (next: number) => {
    const v = snap(next, range);
    if (v !== value) onChange(v);
  };

  const grant = (e: GestureResponderEvent) => {
    const { pageX, pageY, locationX } = e.nativeEvent;
    gesture.current = { pageX, pageY, x: locationX, dragging: false };
  };

  const move = (e: GestureResponderEvent) => {
    const g = gesture.current;
    const dx = e.nativeEvent.pageX - g.pageX;
    const dy = e.nativeEvent.pageY - g.pageY;
    if (!g.dragging) {
      if (Math.abs(dx) < SLOP || Math.abs(dx) <= Math.abs(dy)) return;
      g.dragging = true;
      onDragging?.(true);
    }
    set(valueAt(g.x + dx, width, THUMB, range));
  };

  const release = (e: GestureResponderEvent) => {
    const g = gesture.current;
    const still =
      Math.abs(e.nativeEvent.pageX - g.pageX) < SLOP && Math.abs(e.nativeEvent.pageY - g.pageY) < SLOP;
    if (!g.dragging && still) set(valueAt(g.x, width, THUMB, range));
    end();
  };

  const end = () => {
    if (gesture.current.dragging) onDragging?.(false);
    gesture.current.dragging = false;
  };

  const act = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === 'increment') set(value + keyStep);
    if (e.nativeEvent.actionName === 'decrement') set(value - keyStep);
  };

  // Web only, and not in React Native's view types.
  const keys: object =
    Platform.OS === 'web'
      ? {
          onKeyDown: (e: { key: string; preventDefault: () => void }) => {
            const to: Record<string, number> = {
              ArrowLeft: value - step,
              ArrowDown: value - step,
              ArrowRight: value + step,
              ArrowUp: value + step,
              Home: min,
              End: max,
            };
            if (!(e.key in to)) return;
            e.preventDefault();
            set(to[e.key]);
          },
        }
      : {};

  const fraction = (value - min) / (max - min);
  const left = fraction * Math.max(0, width - THUMB);

  return (
    <View
      {...keys}
      style={[styles.hit, webTouch]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      focusable
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value, text: valueText }}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={valueText}
      accessibilityActions={[
        { name: 'increment', label: actionLabels.increase },
        { name: 'decrement', label: actionLabels.decrease },
      ]}
      onAccessibilityAction={act}
      onStartShouldSetResponder={() => true}
      onResponderGrant={grant}
      onResponderMove={move}
      onResponderRelease={release}
      onResponderTerminate={end}
      onResponderTerminationRequest={() => !gesture.current.dragging}
    >
      {/* Touches land on the outer view, so locationX is measured from its left edge. */}
      <View style={styles.inner} pointerEvents="none">
        <View style={styles.track}>
          <View style={[styles.fill, { width: left + THUMB / 2 }]} />
        </View>
        <View style={[styles.thumb, { left }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hit: { height: TOUCH },
  inner: { flex: 1, justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: 6, backgroundColor: colors.accent },
  thumb: {
    position: 'absolute',
    top: (TOUCH - THUMB) / 2,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: colors.accent,
  },
});
