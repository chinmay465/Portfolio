// Drawn with Views, so they look the same whatever fonts the phone has.
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

const WHITE = '#FFFFFF';

function triangle(width: number, height: number): ViewStyle {
  return {
    width: 0,
    height: 0,
    borderTopWidth: height / 2,
    borderBottomWidth: height / 2,
    borderLeftWidth: width,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: WHITE,
  };
}

export function PlayIcon({ size = 26 }: { size?: number }) {
  return <View style={[triangle(size * 0.85, size), { marginLeft: size * 0.2 }]} />;
}

export function PauseIcon() {
  return (
    <View style={styles.pause}>
      <View style={styles.bar} />
      <View style={styles.bar} />
    </View>
  );
}

/** A three-quarter circle with an arrowhead: clockwise is forward, mirrored is back. */
function TurnArrow({ size, back }: { size: number; back: boolean }) {
  return (
    <View style={{ width: size, height: size, transform: [{ scaleX: back ? -1 : 1 }] }}>
      <View style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }]} />
      <View style={[triangle(8, 11), { position: 'absolute', top: -4.25, left: size / 2 - 2 }]} />
    </View>
  );
}

export function SkipIcon({ back }: { back: boolean }) {
  return (
    <View style={styles.center}>
      <TurnArrow size={36} back={back} />
      <Text style={styles.ten} allowFontScaling={false}>
        10
      </Text>
    </View>
  );
}

export function ReplayIcon() {
  return (
    <View style={styles.center}>
      <TurnArrow size={30} back />
    </View>
  );
}

const CORNERS: ViewStyle[] = [
  { top: 0, left: 0, borderTopWidth: 2.5, borderLeftWidth: 2.5 },
  { top: 0, right: 0, borderTopWidth: 2.5, borderRightWidth: 2.5 },
  { bottom: 0, left: 0, borderBottomWidth: 2.5, borderLeftWidth: 2.5 },
  { bottom: 0, right: 0, borderBottomWidth: 2.5, borderRightWidth: 2.5 },
];
// The same brackets turned inwards.
const INWARD: ViewStyle[] = [CORNERS[3], CORNERS[2], CORNERS[1], CORNERS[0]].map((c, i) => ({
  ...c,
  top: i < 2 ? 0 : undefined,
  bottom: i < 2 ? undefined : 0,
  left: i % 2 ? undefined : 0,
  right: i % 2 ? 0 : undefined,
}));

export function FullscreenIcon({ exit }: { exit: boolean }) {
  return (
    <View style={styles.screen}>
      {(exit ? INWARD : CORNERS).map((corner, i) => (
        <View key={i} style={[styles.corner, corner]} />
      ))}
    </View>
  );
}

/** A screen with caption lines. */
export function TracksIcon() {
  return (
    <View style={styles.captions}>
      <View style={[styles.line, { width: 14 }]} />
      <View style={styles.lines}>
        <View style={[styles.line, { width: 5 }]} />
        <View style={[styles.line, { width: 7 }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  pause: { flexDirection: 'row', gap: 7 },
  bar: { width: 7, height: 26, borderRadius: 2, backgroundColor: WHITE },
  ring: { borderWidth: 2.5, borderColor: WHITE, borderTopColor: 'transparent', transform: [{ rotate: '45deg' }] },
  ten: { position: 'absolute', color: WHITE, fontSize: 12, fontWeight: '800' },
  screen: { width: 20, height: 18 },
  corner: { position: 'absolute', width: 7, height: 7, borderColor: WHITE },
  captions: {
    width: 24,
    height: 18,
    borderWidth: 2,
    borderRadius: 4,
    borderColor: WHITE,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 2,
    gap: 2,
  },
  lines: { flexDirection: 'row', gap: 2 },
  line: { height: 2, backgroundColor: WHITE },
});
