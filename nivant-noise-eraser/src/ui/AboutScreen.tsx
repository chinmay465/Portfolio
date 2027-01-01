import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Header } from './Header';
import { CREDITS, type Strings } from './i18n';
import { colors, radius } from './theme';

export function AboutScreen({ s, onBack, onLang }: { s: Strings; onBack: () => void; onLang: () => void }) {
  const cards = [
    { title: s.howTitle, lines: [s.howBody] },
    { title: s.limitsTitle, lines: s.limits.map((l) => `• ${l}`) },
    { title: s.privacyTitle, lines: [s.privacyBody] },
    { title: s.creditsTitle, lines: CREDITS },
  ];
  return (
    <View style={styles.root}>
      <Header title={s.about} back={{ label: s.back, onPress: onBack }} actions={[{ label: s.langToggle, onPress: onLang }]} />
      <ScrollView contentContainerStyle={styles.wrap}>
        {cards.map((c) => (
          <View key={c.title} style={styles.card}>
            <Text style={styles.title} accessibilityRole="header">
              {c.title}
            </Text>
            {c.lines.map((line) => (
              <Text key={line} style={styles.body}>
                {line}
              </Text>
            ))}
          </View>
        ))}
        {Platform.OS === 'web' && <Text style={styles.preview}>{s.preview}</Text>}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  wrap: { padding: 16, gap: 12, paddingBottom: 32 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 8 },
  title: { fontSize: 17, fontWeight: '800', color: colors.accent },
  body: { fontSize: 15, lineHeight: 23, color: colors.ink },
  preview: { fontSize: 13, color: colors.warn, textAlign: 'center' },
});
