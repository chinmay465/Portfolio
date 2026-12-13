import { Pressable, Text } from 'react-native';
import { ui } from './theme';

export function Chip({ label, on, onPress, hint }: { label: string; on?: boolean; onPress: () => void; hint?: string }) {
  return (
    <Pressable
      onPress={onPress}
      style={[ui.chip, on && ui.chipOn]}
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      accessibilityHint={hint}
    >
      <Text style={[ui.chipText, on && ui.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}
