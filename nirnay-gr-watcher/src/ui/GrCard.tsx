import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatDate } from '../core/dates';
import { baseDepartment } from '../core/text';
import { topicById } from '../core/topics';
import type { Gr } from '../core/types';
import type { Lang, Strings } from './i18n';
import { colors } from './theme';

interface Props {
  gr: Gr;
  lang: Lang;
  s: Strings;
  onPress: () => void;
  reasons?: string[];
  isNew?: boolean;
  snippet?: string | null;
  showDate?: boolean;
}

export function GrCard({ gr, lang, s, onPress, reasons, isNew, snippet, showDate }: Props) {
  const tags = gr.summary.tags.map((id) => topicById(id)).filter((t) => t !== undefined);
  const lead = snippet ?? gr.summary.points[0];
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]} accessibilityRole="button">
      <View style={styles.meta}>
        <Text style={styles.dept} numberOfLines={1}>
          {baseDepartment(gr.department)}
        </Text>
        {showDate ? <Text style={styles.date}>{formatDate(gr.date, lang)}</Text> : null}
        {isNew ? <Text style={styles.new}>{s.newBadge}</Text> : null}
      </View>
      <Text style={styles.title}>{gr.title}</Text>
      {lead ? (
        <Text style={styles.lead} numberOfLines={3}>
          {lead}
        </Text>
      ) : null}
      {tags.length || reasons?.length ? (
        <View style={styles.tags}>
          {reasons?.map((r) => (
            <Text key={`r-${r}`} style={[styles.tag, styles.reason]}>
              {r}
            </Text>
          ))}
          {tags.map((t) => (
            <Text key={t.id} style={styles.tag}>
              {lang === 'mr' ? t.mr : t.en}
            </Text>
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 10, padding: 14, marginHorizontal: 16, marginBottom: 10, borderWidth: 1, borderColor: colors.line, gap: 6 },
  pressed: { opacity: 0.85 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dept: { flexShrink: 1, fontSize: 12, color: colors.muted, fontWeight: '600' },
  date: { fontSize: 12, color: colors.muted },
  new: { fontSize: 11, fontWeight: '700', color: '#FFFFFF', backgroundColor: colors.good, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4, overflow: 'hidden' },
  title: { fontSize: 16, lineHeight: 24, color: colors.ink, fontWeight: '600' },
  lead: { fontSize: 14, lineHeight: 21, color: colors.muted },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  tag: { fontSize: 12, color: colors.accent, backgroundColor: colors.accentSoft, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, overflow: 'hidden' },
  reason: { color: '#FFFFFF', backgroundColor: colors.accent },
});
