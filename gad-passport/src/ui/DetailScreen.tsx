import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { checkStamp, distance, formatDistance, type StampCheck } from '../core/geo';
import { districtName, fortName } from '../core/passport';
import type { Fix, Fort } from '../core/types';
import { locate } from '../data/location';
import { formatDate, type Strings } from './i18n';
import { reasonText } from './StampScreen';
import { colors, radius } from './theme';
import { DATA, type Gad } from './useGad';

export function DetailScreen({ app, s, fort, onClose }: { app: Gad; s: Strings; fort: Fort; onClose: () => void }) {
  const { lang } = app;
  const st = app.stampOf(fort.id);
  const district = DATA.districts.find((d) => d.id === fort.district);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ fix: Fix; check: StampCheck } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const other = lang === 'mr' ? fort.en : fort.mr;

  async function check() {
    setBusy(true);
    setErr(null);
    const r = await locate();
    setBusy(false);
    if (!r.ok) return setErr(r.error === 'permission' ? s.permissionDenied : s.locationError);
    setRes({ fix: r.fix, check: checkStamp(fort, r.fix) });
  }

  const mapUrl = `https://www.openstreetmap.org/?mlat=${fort.lat}&mlon=${fort.lng}#map=16/${fort.lat}/${fort.lng}`;
  const wikiTitle = lang === 'mr' ? (fort.wiki?.mr ?? fort.wiki?.en) : (fort.wiki?.en ?? fort.wiki?.mr);
  const wikiLang = wikiTitle && wikiTitle === fort.wiki?.mr ? 'mr' : 'en';

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Pressable onPress={onClose} accessibilityRole="button" style={styles.back}>
        <Text style={styles.backText}>{s.back}</Text>
      </Pressable>
      <View style={styles.card}>
        <Text style={styles.name} accessibilityRole="header">
          {fortName(fort, lang)}
        </Text>
        {other && other !== fortName(fort, lang) && <Text style={styles.other}>{other}</Text>}
        <View style={styles.facts}>
          {district && <Fact label={s.district} value={districtName(district, lang)} />}
          <Fact label="" value={s.type[fort.type]} />
          {fort.top != null && <Fact label={s.height} value={s.metres(fort.top)} />}
        </View>
        {st ? (
          <View style={styles.stampMark}>
            <Text style={styles.stampText}>{s.stampedOn(formatDate(st.at, lang))}</Text>
          </View>
        ) : (
          <Text style={styles.notYet}>{s.notYet}</Text>
        )}
      </View>

      {!st && (
        <View style={styles.card}>
          <Pressable onPress={check} disabled={busy} style={styles.primary} accessibilityRole="button">
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>📍 {s.checkInButton}</Text>}
          </Pressable>
          {err && <Text style={styles.err}>{err}</Text>}
          {res &&
            (res.check.ok ? (
              <Pressable
                onPress={() =>
                  app.stamp({
                    fortId: fort.id,
                    at: new Date().toISOString(),
                    lat: res.fix.lat,
                    lng: res.fix.lng,
                    accuracy: res.fix.accuracy,
                  })
                }
                style={[styles.primary, { backgroundColor: colors.stamp }]}
                accessibilityRole="button"
              >
                <Text style={styles.primaryText}>🏰 {s.stampNow}</Text>
              </Pressable>
            ) : (
              <Text style={styles.reason}>
                {reasonText(s, res.check)} ({formatDistance(distance(res.fix.lat, res.fix.lng, fort.lat, fort.lng))}{' '}
                {s.away})
              </Text>
            ))}
          {fort.approx && <Text style={styles.meta}>{s.approxNote}</Text>}
        </View>
      )}

      <View style={styles.links}>
        <Pressable onPress={() => Linking.openURL(mapUrl)} style={styles.secondary} accessibilityRole="link">
          <Text style={styles.secondaryText}>{s.openMap}</Text>
        </Pressable>
        {wikiTitle && (
          <Pressable
            onPress={() =>
              Linking.openURL(`https://${wikiLang}.wikipedia.org/wiki/${encodeURIComponent(wikiTitle.replace(/ /g, '_'))}`)
            }
            style={styles.secondary}
            accessibilityRole="link"
          >
            <Text style={styles.secondaryText}>{s.wikipedia}</Text>
          </Pressable>
        )}
      </View>
    </ScrollView>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      {!!label && <Text style={styles.factLabel}>{label}</Text>}
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 12, paddingBottom: 40 },
  back: { alignSelf: 'flex-start', paddingVertical: 6 },
  backText: { fontSize: 16, color: colors.saffron, fontWeight: '700' },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, borderWidth: 1, borderColor: colors.line, gap: 10 },
  name: { fontSize: 28, fontWeight: '900', color: colors.ink },
  other: { fontSize: 16, color: colors.muted, marginTop: -6 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fact: { backgroundColor: colors.saffronSoft, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 6 },
  factLabel: { fontSize: 11, color: colors.muted },
  factValue: { fontSize: 14, fontWeight: '700', color: colors.ink },
  stampMark: {
    alignSelf: 'flex-start',
    borderWidth: 3,
    borderColor: colors.stamp,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 6,
    transform: [{ rotate: '-5deg' }],
  },
  stampText: { color: colors.stamp, fontWeight: '900', fontSize: 16 },
  notYet: { color: colors.muted, fontSize: 14 },
  primary: { backgroundColor: colors.saffron, borderRadius: radius.md, paddingVertical: 13, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  err: { color: colors.stamp },
  reason: { color: colors.warn, fontWeight: '600', fontSize: 15 },
  meta: { fontSize: 13, color: colors.muted },
  links: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  secondary: { borderWidth: 1, borderColor: colors.saffron, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 10 },
  secondaryText: { color: colors.saffron, fontWeight: '700', fontSize: 15 },
});
