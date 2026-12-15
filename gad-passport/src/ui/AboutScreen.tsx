import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { openLink } from './openLink';
import type { Strings } from './i18n';
import { colors, radius } from './theme';
import { DATA, type Gad } from './useGad';

export function AboutScreen({ app, s, onClose }: { app: Gad; s: Strings; onClose: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Pressable onPress={onClose} accessibilityRole="button" style={styles.back}>
        <Text style={styles.backText}>{s.back}</Text>
      </Pressable>
      <View style={styles.card}>
        <Text style={styles.title} accessibilityRole="header">
          {s.aboutTitle}
        </Text>
        <Text style={styles.body}>{s.aboutBody}</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.title} accessibilityRole="header">
          {s.dataTitle}
        </Text>
        <Text style={styles.body}>{s.dataBody}</Text>
        <Text style={styles.body}>{s.dataLimits}</Text>
        <Text style={styles.meta}>
          {DATA.forts.length} · {DATA.version}
        </Text>
        <View style={styles.row}>
          <Pressable onPress={() => openLink('https://www.openstreetmap.org/copyright')} accessibilityRole="link">
            <Text style={styles.link}>© OpenStreetMap</Text>
          </Pressable>
          <Pressable onPress={() => openLink('https://www.wikidata.org/')} accessibilityRole="link">
            <Text style={styles.link}>Wikidata</Text>
          </Pressable>
        </View>
      </View>
      <View style={styles.card}>
        {!confirm ? (
          <Pressable onPress={() => setConfirm(true)} accessibilityRole="button">
            <Text style={styles.danger}>{s.resetAll}</Text>
          </Pressable>
        ) : (
          <View style={{ gap: 10 }}>
            <Text style={styles.body}>{s.resetConfirm}</Text>
            <View style={styles.row}>
              <Pressable
                onPress={() => {
                  app.clearStamps();
                  setConfirm(false);
                }}
                accessibilityRole="button"
              >
                <Text style={styles.danger}>{s.yes}</Text>
              </Pressable>
              <Pressable onPress={() => setConfirm(false)} accessibilityRole="button">
                <Text style={styles.link}>{s.cancel}</Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 12, paddingBottom: 40 },
  back: { alignSelf: 'flex-start', paddingVertical: 6 },
  backText: { fontSize: 16, color: colors.saffron, fontWeight: '700' },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, borderWidth: 1, borderColor: colors.line, gap: 10 },
  title: { fontSize: 18, fontWeight: '800', color: colors.ink },
  body: { fontSize: 15, color: colors.ink, lineHeight: 22 },
  meta: { fontSize: 12, color: colors.muted },
  row: { flexDirection: 'row', gap: 18, flexWrap: 'wrap' },
  link: { color: colors.saffron, fontWeight: '700', fontSize: 15 },
  danger: { color: colors.stamp, fontWeight: '700', fontSize: 15 },
});
