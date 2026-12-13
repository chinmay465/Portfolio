import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';
import { formatDate } from '../core/dates';
import { baseDepartment } from '../core/text';
import { TOPICS } from '../core/topics';
import type { Gr } from '../core/types';
import { Chip } from './Chip';
import { GrCard } from './GrCard';
import type { Lang, Strings } from './i18n';
import { colors, ui } from './theme';
import type { Nirnay } from './useNirnay';

export function FeedScreen({ app, s, lang, onOpen }: { app: Nirnay; s: Strings; lang: Lang; onOpen: (gr: Gr) => void }) {
  const [dept, setDept] = useState<string | null>(null);
  const [topic, setTopic] = useState<string | null>(null);

  const departments = useMemo(() => {
    const counts = new Map<string, number>();
    for (const gr of app.feedItems) counts.set(baseDepartment(gr.department), (counts.get(baseDepartment(gr.department)) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  }, [app.feedItems]);
  const topics = useMemo(() => TOPICS.filter((t) => app.feedItems.some((g) => g.summary.tags.includes(t.id))), [app.feedItems]);

  const sections = useMemo(() => {
    const byDate = new Map<string, Gr[]>();
    for (const gr of app.feedItems) {
      if (dept && baseDepartment(gr.department) !== dept) continue;
      if (topic && !gr.summary.tags.includes(topic)) continue;
      byDate.set(gr.date, [...(byDate.get(gr.date) ?? []), gr]);
    }
    return [...byDate.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([date, data]) => ({ date, data }));
  }, [app.feedItems, dept, topic]);

  if (app.status === 'loading' && app.feedItems.length === 0) {
    return (
      <View style={ui.empty}>
        <ActivityIndicator color={colors.accent} />
        <Text style={ui.muted}>{s.loading}</Text>
      </View>
    );
  }

  const header = (
    <View style={styles.header}>
      {app.status === 'offline' ? <Text style={styles.banner}>{s.offline}</Text> : null}
      {app.index ? (
        <Text style={ui.muted}>
          {s.updated}: {new Date(app.index.updatedAt).toLocaleString(lang === 'mr' ? 'mr-IN' : 'en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
        </Text>
      ) : null}
      {topics.length ? (
        <>
          <Text style={ui.h2}>{s.topics}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollRow}>
            <Chip label={s.all} on={!topic} onPress={() => setTopic(null)} />
            {topics.map((t) => (
              <Chip key={t.id} label={lang === 'mr' ? t.mr : t.en} on={topic === t.id} onPress={() => setTopic(topic === t.id ? null : t.id)} />
            ))}
          </ScrollView>
        </>
      ) : null}
      {departments.length > 1 ? (
        <>
          <Text style={ui.h2}>{s.departments}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollRow}>
            <Chip label={s.allDepartments} on={!dept} onPress={() => setDept(null)} />
            {departments.map((d) => (
              <Chip key={d} label={d} on={dept === d} onPress={() => setDept(dept === d ? null : d)} />
            ))}
          </ScrollView>
        </>
      ) : null}
    </View>
  );

  return (
    <SectionList
      style={ui.screen}
      sections={sections}
      keyExtractor={(gr) => gr.code}
      ListHeaderComponent={header}
      stickySectionHeadersEnabled={false}
      renderSectionHeader={({ section }) => (
        <Text style={styles.day} accessibilityRole="header">
          {formatDate(section.date, lang)} · {s.grs(section.data.length)}
        </Text>
      )}
      renderItem={({ item }) => <GrCard gr={item} lang={lang} s={s} onPress={() => onOpen(item)} />}
      ListEmptyComponent={
        <View style={ui.empty}>
          <Text style={[ui.muted, styles.center]}>{app.feedItems.length ? s.noMatches : app.status === 'error' ? s.offline : s.noData}</Text>
          {app.status === 'error' ? (
            <Pressable style={ui.button} onPress={app.refresh} accessibilityRole="button">
              <Text style={ui.buttonText}>{s.retry}</Text>
            </Pressable>
          ) : null}
        </View>
      }
      ListFooterComponent={<Text style={[ui.muted, styles.footer]}>{s.source}</Text>}
      onRefresh={app.refresh}
      refreshing={app.status === 'loading'}
      contentContainerStyle={styles.list}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 24, maxWidth: 760, width: '100%', alignSelf: 'center' },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  banner: { backgroundColor: colors.warnSoft, color: colors.warn, padding: 10, borderRadius: 8, marginBottom: 8, fontSize: 13 },
  scrollRow: { gap: 8, paddingRight: 16 },
  day: { fontSize: 14, fontWeight: '700', color: colors.ink, marginHorizontal: 16, marginTop: 18, marginBottom: 8 },
  center: { textAlign: 'center' },
  footer: { paddingHorizontal: 16, paddingTop: 12, textAlign: 'center' },
});
