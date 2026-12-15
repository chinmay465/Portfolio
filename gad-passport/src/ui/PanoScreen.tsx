import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fortName } from '../core/passport';
import type { Fort } from '../core/types';
import type { Strings } from './i18n';
import { openLink } from './openLink';
import { PanoFrame } from './PanoFrame';
import { panoHtml, type Pano } from './panoHtml';
import { colors } from './theme';
import type { Gad } from './useGad';

/** Full-screen 360° photo from Wikimedia Commons: drag to look around, pinch to zoom. */
export function PanoScreen({ app, s, fort, pano, onClose }: { app: Gad; s: Strings; fort: Fort; pano: Pano; onClose: () => void }) {
  const html = useMemo(() => panoHtml(pano, s.panoLoading, s.panoFailed), [pano, s]);
  return (
    <View style={styles.root}>
      <View style={styles.bar}>
        <Pressable onPress={onClose} accessibilityRole="button" style={styles.back}>
          <Text style={styles.backText}>{s.back}</Text>
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {fortName(fort, app.lang)} · 360°
        </Text>
      </View>
      <View style={styles.frame}>
        <PanoFrame html={html} title={`${fortName(fort, app.lang)} 360°`} />
      </View>
      <Pressable onPress={() => openLink(pano.page)} accessibilityRole="link" style={styles.credit}>
        <Text style={styles.creditText} numberOfLines={2}>
          {s.panoCredit(pano.artist || '?', pano.license || 'Wikimedia Commons')}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#111' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.bg },
  back: { paddingVertical: 6 },
  backText: { fontSize: 16, color: colors.saffron, fontWeight: '700' },
  title: { flex: 1, fontSize: 16, fontWeight: '800', color: colors.ink },
  frame: { flex: 1 },
  credit: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.bg },
  creditText: { fontSize: 12, color: colors.muted },
});
