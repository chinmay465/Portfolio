import { FlatList, StyleSheet, Text } from 'react-native';
import type { Gr } from '../core/types';
import { GrCard } from './GrCard';
import type { Lang, Strings } from './i18n';
import { ui } from './theme';

export function SavedScreen({ saved, s, lang, onOpen }: { saved: Gr[]; s: Strings; lang: Lang; onOpen: (gr: Gr) => void }) {
  return (
    <FlatList
      style={ui.screen}
      contentContainerStyle={styles.list}
      data={saved}
      keyExtractor={(g) => g.code}
      ListEmptyComponent={<Text style={[ui.muted, styles.empty]}>{s.savedEmpty}</Text>}
      renderItem={({ item }) => <GrCard gr={item} lang={lang} s={s} showDate onPress={() => onOpen(item)} />}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingTop: 12, paddingBottom: 24, maxWidth: 760, width: '100%', alignSelf: 'center' },
  empty: { padding: 24, textAlign: 'center' },
});
