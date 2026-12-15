import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { passportLink, WEB_URL } from '../core/friendCode';
import { byDistrict, countByType, districtName, rankFor } from '../core/passport';
import type { Strings } from './i18n';
import { shareImage, shareText } from './share';
import { colors, radius } from './theme';
import { DATA, type Gad } from './useGad';

/** The picture that goes to WhatsApp or Instagram: count, rank and every district's forts as dots. */
export function ShareCard({ app, s, onClose }: { app: Gad; s: Strings; onClose: () => void }) {
  const { lang, stampedIds } = app;
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const count = stampedIds.size;
  const rank = rankFor(count).rank;
  const rankName = lang === 'mr' ? rank.mr : rank.en;
  const types = countByType(DATA.forts, stampedIds);
  const groups = byDistrict(DATA.districts, DATA.forts, stampedIds, lang);
  const text = s.shareText(count, rankName);

  async function onImage() {
    const r = await shareImage(ref, text);
    setMsg(r === 'failed' ? s.shareFailed : null);
  }

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Pressable onPress={onClose} accessibilityRole="button" style={styles.back}>
        <Text style={styles.backText}>{s.back}</Text>
      </Pressable>

      <View ref={ref} collapsable={false} style={styles.card}>
        <Text style={styles.brand}>{s.appName}</Text>
        <Text style={styles.big}>{s.cardTitle(count)}</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{rankName}</Text>
        </View>
        <Text style={styles.types}>
          {s.type.hill} {types.hill} · {s.type.sea} {types.sea} · {s.type.land} {types.land}
        </Text>
        <View style={styles.mosaic}>
          {groups.map((g) => (
            <View key={g.district.id} style={styles.block}>
              <Text style={[styles.dName, g.stamped > 0 && styles.dNameOn]} numberOfLines={1}>
                {districtName(g.district, lang)}
              </Text>
              <View style={styles.dots}>
                {g.forts.map((f) => (
                  <View key={f.id} style={[styles.dot, stampedIds.has(f.id) && styles.dotOn]} />
                ))}
              </View>
            </View>
          ))}
        </View>
        <Text style={styles.footer}>
          {s.cardFooter} · {WEB_URL.replace('https://', '')}
        </Text>
      </View>

      <Pressable onPress={onImage} style={styles.primary} accessibilityRole="button">
        <Text style={styles.primaryText}>{s.shareCard}</Text>
      </Pressable>
      <Pressable
        onPress={() => shareText(`${text}\n${passportLink(app.code)}`, passportLink(app.code))}
        style={styles.secondary}
        accessibilityRole="button"
      >
        <Text style={styles.secondaryText}>{s.shareCode}</Text>
      </Pressable>
      {msg && <Text style={styles.msg}>{msg}</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 12, paddingBottom: 40, alignItems: 'center' },
  back: { alignSelf: 'flex-start', paddingVertical: 6 },
  backText: { fontSize: 16, color: colors.saffron, fontWeight: '700' },
  card: {
    width: 360,
    minHeight: 450,
    backgroundColor: '#2A1F17',
    borderRadius: radius.lg,
    padding: 22,
    gap: 8,
  },
  brand: { color: '#F6DCC6', fontSize: 15, fontWeight: '700', letterSpacing: 1 },
  big: { color: '#FFFBF3', fontSize: 30, fontWeight: '900', lineHeight: 38 },
  badge: {
    alignSelf: 'flex-start',
    borderWidth: 2,
    borderColor: '#E9A23B',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 3,
    transform: [{ rotate: '-3deg' }],
  },
  badgeText: { color: '#E9A23B', fontSize: 16, fontWeight: '900' },
  types: { color: '#CDBBA6', fontSize: 13 },
  mosaic: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  block: { width: 99, gap: 2 },
  dName: { color: '#8A7F72', fontSize: 9 },
  dNameOn: { color: '#F6DCC6', fontWeight: '700' },
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#4A3D31' },
  dotOn: { backgroundColor: '#E9A23B' },
  footer: { color: '#8A7F72', fontSize: 11, marginTop: 'auto', paddingTop: 10 },
  primary: { backgroundColor: colors.saffron, borderRadius: radius.md, paddingVertical: 13, width: 360, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  secondary: {
    borderWidth: 1,
    borderColor: colors.saffron,
    borderRadius: radius.md,
    paddingVertical: 12,
    width: 360,
    alignItems: 'center',
  },
  secondaryText: { color: colors.saffron, fontWeight: '700', fontSize: 15 },
  msg: { color: colors.stamp },
});
