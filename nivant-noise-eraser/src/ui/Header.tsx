import { StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { colors } from './theme';

interface Props {
  title?: string;
  back?: { label: string; onPress: () => void };
  actions: { label: string; onPress: () => void }[];
}

export function Header({ title, back, actions }: Props) {
  return (
    <View style={styles.row}>
      {back && <Button label={back.label} onPress={back.onPress} kind="plain" />}
      <View style={styles.middle}>
        {title && (
          <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
            {title}
          </Text>
        )}
      </View>
      {actions.map((a) => (
        <Button key={a.label} label={a.label} onPress={a.onPress} kind="plain" />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingVertical: 4, gap: 4 },
  middle: { flex: 1 },
  title: { fontSize: 18, fontWeight: '800', color: colors.ink, paddingHorizontal: 6 },
});
