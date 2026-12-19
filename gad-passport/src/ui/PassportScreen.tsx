import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { byDistrict, countByType, districtName, fortName, rankFor } from '../core/passport';
import type { Fort } from '../core/types';
import type { Strings } from './i18n';
import { useInstall } from './pwa';
import { colors, radius } from './theme';
import { DATA, type Gad } from './useGad';

interface Props {
  app: Gad;
  s: Strings;
  onOpen: (f: Fort) => void;
  onShare: () => void;
}

export function PassportScreen({ app, s, onOpen, onShare }: Props) {
  const { lang, stampedIds } = app;
  const [q, setQ] = useState('');
  const total = DATA.forts.length;
  const count = stampedIds.size;
  const { rank, next, toNext } = rankFor(count);
  const types = countByType(DATA.forts, stampedIds);

  const groups = useMemo(() => {
    const all = byDistrict(DATA.districts, DATA.forts, stampedIds, lang);
    const needle = q.trim().toLowerCase();
    if (!needle) return all;
    return all
      .map((g) => ({
        ...g,
        forts: g.forts.filter(
          (f) => f.en.toLowerCase().includes(needle) || (f.mr ?? '').includes(q.trim()),
        ),
      }))
      .filter((g) => g.forts.length);
  }, [stampedIds, lang, q]);

  return (
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      <InstallCard s={s} />
      <View style={styles.hero}>
        <Text style={styles.count} accessibilityLabel={`${count} ${s.of} ${total} ${s.fortsClimbed}`}>
          {count}
          <Text style={styles.total}> / {total}</Text>
        </Text>
        <Text style={styles.climbed}>{s.fortsClimbed}</Text>
        <View style={styles.rankRow}>
          <Text style={styles.rank}>{lang === 'mr' ? rank.mr : rank.en}</Text>
          <Text style={styles.next}>{next ? s.toNext(toNext, lang === 'mr' ? next.mr : next.en) : s.topRank}</Text>
        </View>
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${total ? Math.max(1.5, (count / total) * 100) : 0}%` }]} />
        </View>
        <View style={styles.types}>
          {(['hill', 'sea', 'land'] as const).map((t) => (
            <Text key={t} style={styles.type}>
              {s.type[t]} <Text style={styles.typeN}>{types[t]}</Text>
            </Text>
          ))}
        </View>
        <Pressable onPress={onShare} style={styles.share} accessibilityRole="button">
          <Text style={styles.shareText}>{s.shareCard}</Text>
        </Pressable>
      </View>

      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder={s.searchForts}
        placeholderTextColor={colors.stone}
        style={styles.search}
        accessibilityLabel={s.searchForts}
      />
      {groups.length === 0 && <Text style={styles.empty}>{s.noMatch}</Text>}

      {groups.map((g) => (
        <View key={g.district.id} style={styles.district}>
          <View style={styles.dHead}>
            <Text style={styles.dName} accessibilityRole="header">
              {districtName(g.district, lang)}
            </Text>
            <Text style={styles.dCount}>
              {g.stamped}/{g.forts.length}
            </Text>
          </View>
          <View style={styles.grid}>
            {g.forts.map((f) => {
              const on = stampedIds.has(f.id);
              return (
                <Pressable
                  key={f.id}
                  onPress={() => onOpen(f)}
                  style={[styles.chip, on && styles.chipOn]}
                  accessibilityRole="button"
                  accessibilityLabel={`${fortName(f, lang)}${on ? `, ${s.stamped}` : ''}`}
                >
                  <Text style={[styles.chipText, on && styles.chipTextOn]} numberOfLines={1}>
                    {on ? '✓ ' : ''}
                    {fortName(f, lang)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

/** Website only: invites installing to the home screen so the app works offline on the fort. */
function InstallCard({ s }: { s: Strings }) {
  const inst = useInstall();
  const [hidden, setHidden] = useState(false);
  if (!inst.show || hidden) return null;
  return (
    <View style={styles.install}>
      <Text style={styles.installTitle}>📲 {s.installTitle}</Text>
      <Text style={styles.installBody}>{s.installBody}</Text>
      {!inst.canPrompt && <Text style={styles.installBody}>{inst.ios ? s.installIos : s.installOther}</Text>}
      <View style={styles.installRow}>
        {inst.canPrompt && (
          <Pressable onPress={inst.install} style={styles.installButton} accessibilityRole="button">
            <Text style={styles.installButtonText}>{s.installButton}</Text>
          </Pressable>
        )}
        <Pressable onPress={() => setHidden(true)} style={styles.later} accessibilityRole="button">
          <Text style={styles.laterText}>{s.later}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  install: {
    backgroundColor: colors.saffronSoft,
    borderRadius: radius.lg,
    padding: 16,
    gap: 6,
    borderWidth: 1,
    borderColor: colors.line,
  },
  installTitle: { fontSize: 17, fontWeight: '800', color: colors.ink },
  installBody: { fontSize: 14, color: colors.ink, lineHeight: 20 },
  installRow: { flexDirection: 'row', gap: 12, alignItems: 'center', marginTop: 4 },
  installButton: { backgroundColor: colors.saffron, borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 18 },
  installButtonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  later: { paddingVertical: 10, paddingHorizontal: 8 },
  laterText: { color: colors.saffron, fontSize: 15, fontWeight: '700' },
  wrap: { padding: 16, paddingBottom: 40, gap: 12 },
  hero: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.line,
  },
  count: { fontSize: 48, fontWeight: '800', color: colors.stamp },
  total: { fontSize: 22, fontWeight: '600', color: colors.muted },
  climbed: { fontSize: 15, color: colors.muted, marginTop: -4 },
  rankRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 10, flexWrap: 'wrap' },
  rank: { fontSize: 18, fontWeight: '700', color: colors.saffron },
  next: { fontSize: 13, color: colors.muted },
  bar: { height: 8, backgroundColor: colors.saffronSoft, borderRadius: 4, marginTop: 10, overflow: 'hidden' },
  barFill: { height: 8, backgroundColor: colors.saffron },
  types: { flexDirection: 'row', gap: 14, marginTop: 10, flexWrap: 'wrap' },
  type: { fontSize: 13, color: colors.muted },
  typeN: { fontWeight: '700', color: colors.ink },
  share: {
    marginTop: 14,
    alignSelf: 'flex-start',
    backgroundColor: colors.saffron,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.md,
  },
  shareText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  search: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.ink,
  },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 20 },
  district: { gap: 8, marginTop: 6 },
  dHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  dName: { fontSize: 17, fontWeight: '700', color: colors.ink },
  dCount: { fontSize: 13, color: colors.muted, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    maxWidth: '100%',
  },
  chipOn: { backgroundColor: colors.stampSoft, borderColor: colors.stamp },
  chipText: { fontSize: 14, color: colors.ink },
  chipTextOn: { color: colors.stamp, fontWeight: '700' },
});
