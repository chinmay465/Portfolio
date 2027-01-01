import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, radius, TOUCH } from './theme';

type Kind = 'primary' | 'secondary' | 'plain';

interface Props {
  label: string;
  onPress: () => void;
  kind?: Kind;
  disabled?: boolean;
  big?: boolean;
}

export function Button({ label, onPress, kind = 'primary', disabled, big }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [styles.base, styles[kind], big && styles.big, disabled && styles.off, pressed && styles.pressed]}
    >
      <Text style={[styles.text, kind === 'primary' ? styles.onPrimary : styles.onOther, big && styles.bigText, disabled && styles.offText]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: TOUCH,
    minWidth: TOUCH,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: colors.accent },
  secondary: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  plain: { paddingHorizontal: 10 },
  big: { minHeight: 64, paddingHorizontal: 36, borderRadius: radius.lg },
  pressed: { opacity: 0.75 },
  off: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  text: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  bigText: { fontSize: 20 },
  onPrimary: { color: colors.onAccent },
  onOther: { color: colors.accent },
  // Still readable when off: the reason is written underneath.
  offText: { color: colors.muted },
});
