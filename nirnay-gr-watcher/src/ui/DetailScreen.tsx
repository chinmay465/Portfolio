import { Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { formatDate } from '../core/dates';
import { baseDepartment } from '../core/text';
import { topicById } from '../core/topics';
import type { Gr } from '../core/types';
import type { Lang, Strings } from './i18n';
import { colors, ui } from './theme';

interface Props {
  gr: Gr;
  lang: Lang;
  s: Strings;
  saved: boolean;
  onToggleSave: () => void;
  onBack: () => void;
}

export function DetailScreen({ gr, lang, s, saved, onToggleSave, onBack }: Props) {
  const { points, facts, quality } = gr.summary;
  const tags = gr.summary.tags.map((id) => topicById(id)).filter((t) => t !== undefined);
  return (
    <ScrollView style={ui.screen} contentContainerStyle={styles.content}>
      <Pressable onPress={onBack} accessibilityRole="button" style={styles.back}>
        <Text style={styles.backText}>‹ {s.back}</Text>
      </Pressable>
      <Text style={styles.dept}>{baseDepartment(gr.department)}</Text>
      <Text style={styles.title} accessibilityRole="header">
        {gr.title}
      </Text>
      {tags.length ? (
        <View style={styles.tags}>
          {tags.map((t) => (
            <Text key={t.id} style={styles.tag}>
              {lang === 'mr' ? t.mr : t.en}
            </Text>
          ))}
        </View>
      ) : null}

      <View style={styles.actions}>
        <Pressable style={[ui.button, styles.grow]} onPress={() => Linking.openURL(gr.pdfUrl)} accessibilityRole="link">
          <Text style={ui.buttonText}>{s.openPdf}</Text>
        </Pressable>
        <Pressable style={[ui.buttonGhost, styles.grow]} onPress={onToggleSave} accessibilityRole="button" accessibilityState={{ selected: saved }}>
          <Text style={ui.buttonGhostText}>{saved ? `✓ ${s.unsave}` : s.save}</Text>
        </Pressable>
        <Pressable
          style={ui.buttonGhost}
          onPress={() => Share.share({ message: `${gr.title}\n${gr.pdfUrl}` }).catch(() => {})}
          accessibilityRole="button"
        >
          <Text style={ui.buttonGhostText}>{s.share}</Text>
        </Pressable>
      </View>

      <Text style={ui.h2}>{s.summary}</Text>
      {points.length ? (
        points.map((p, i) => (
          <View key={i} style={styles.point}>
            <Text style={styles.bullet}>{i + 1}.</Text>
            <Text style={[ui.body, styles.grow]}>{p}</Text>
          </View>
        ))
      ) : (
        <Text style={ui.muted}>{s.noText}</Text>
      )}
      {quality === 'noisy' ? <Text style={styles.warn}>{s.noisyNote}</Text> : null}

      {facts.length ? (
        <>
          <Text style={ui.h2}>{s.keyFacts}</Text>
          <View style={styles.tags}>
            {facts.map((f) => (
              <Text key={f} style={styles.fact}>
                {f}
              </Text>
            ))}
          </View>
        </>
      ) : null}

      <View style={styles.table}>
        <Row label={s.date} value={formatDate(gr.date, lang)} />
        <Row label={s.department} value={gr.department} />
        <Row label={s.code} value={gr.code} />
        {gr.sizeKB ? <Row label={s.size} value={`${gr.sizeKB} KB`} /> : null}
      </View>
      {points.length ? <Text style={ui.muted}>{s.summaryNote}</Text> : null}
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} selectable>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40, maxWidth: 760, width: '100%', alignSelf: 'center' },
  back: { alignSelf: 'flex-start', paddingVertical: 8, marginBottom: 4 },
  backText: { color: colors.accent, fontSize: 16, fontWeight: '600' },
  dept: { fontSize: 13, color: colors.muted, fontWeight: '600', marginBottom: 6 },
  title: { fontSize: 20, lineHeight: 30, fontWeight: '700', color: colors.ink },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  tag: { fontSize: 13, color: colors.accent, backgroundColor: colors.accentSoft, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, overflow: 'hidden' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 16 },
  grow: { flex: 1 },
  point: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  bullet: { fontSize: 15, lineHeight: 23, color: colors.accent, fontWeight: '700' },
  warn: { fontSize: 13, lineHeight: 19, color: colors.warn, backgroundColor: colors.warnSoft, padding: 10, borderRadius: 8, marginTop: 4 },
  fact: { fontSize: 14, color: colors.ink, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, overflow: 'hidden' },
  table: { marginTop: 20, marginBottom: 12, borderTopWidth: 1, borderColor: colors.line },
  row: { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderColor: colors.line, gap: 12 },
  rowLabel: { width: 110, fontSize: 13, color: colors.muted },
  rowValue: { flex: 1, fontSize: 14, color: colors.ink },
});
