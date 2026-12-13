import { useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { search } from '../core/match';
import type { Gr } from '../core/types';
import { Chip } from './Chip';
import { GrCard } from './GrCard';
import type { Lang, Strings } from './i18n';
import { ui } from './theme';
import { FEED_DAYS, type Nirnay } from './useNirnay';

const RANGES = [FEED_DAYS, 30, 120];

export function SearchScreen({ app, s, lang, onOpen }: { app: Nirnay; s: Strings; lang: Lang; onOpen: (gr: Gr) => void }) {
  const [query, setQuery] = useState('');
  const [range, setRange] = useState(FEED_DAYS);
  const { ensureDays } = app;
  useEffect(() => {
    ensureDays(range).catch(() => {});
  }, [range, ensureDays]);

  const pool = useMemo(() => {
    const dates = new Set(app.days.slice(0, range).map((d) => d.date));
    return app.items.filter((g) => dates.has(g.date));
  }, [app.days, app.items, range]);
  const hits = useMemo(() => search(pool, query), [pool, query]);

  return (
    <FlatList
      style={ui.screen}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      data={hits}
      keyExtractor={(h) => h.gr.code}
      ListHeaderComponent={
        <View style={styles.header}>
          <TextInput
            style={ui.input}
            value={query}
            onChangeText={setQuery}
            placeholder={s.searchPlaceholder}
            accessibilityLabel={s.search}
            autoCorrect={false}
            returnKeyType="search"
          />
          <Text style={ui.h2}>{s.searchRange}</Text>
          <View style={ui.chipRow}>
            {RANGES.map((n) => (
              <Chip key={n} label={s.days(n)} on={range === n} onPress={() => setRange(n)} />
            ))}
          </View>
          {query.trim() ? <Text style={[ui.muted, styles.count]}>{s.results(hits.length)}</Text> : <Text style={[ui.muted, styles.count]}>{s.searchHint}</Text>}
        </View>
      }
      renderItem={({ item }) => <GrCard gr={item.gr} lang={lang} s={s} snippet={item.snippet} showDate onPress={() => onOpen(item.gr)} />}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 24, maxWidth: 760, width: '100%', alignSelf: 'center' },
  header: { padding: 16, paddingBottom: 8 },
  count: { marginTop: 14 },
});
