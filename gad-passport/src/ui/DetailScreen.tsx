import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { checkStamp, distance, formatDistance, type StampCheck } from '../core/geo';
import { districtName, fortName } from '../core/passport';
import type { Fix, Fort } from '../core/types';
import { useFortInfo } from '../data/fortInfo';
import { HistoryCard, PanoCard } from './FortInfoCards';
import { formatDate, type Strings } from './i18n';
import { openLink } from './openLink';
import { GpsWait, reasonText } from './StampScreen';
import { colors, radius } from './theme';
import { DATA, type Gad } from './useGad';
import type { Pano } from './panoHtml';
import { useLocate } from './useLocate';

export function DetailScreen({
  app,
  s,
  fort,
  onClose,
  onPano,
}: {
  app: Gad;
  s: Strings;
  fort: Fort;
  onClose: () => void;
  onPano: (p: Pano) => void;
}) {
  const { lang } = app;
  const info = useFortInfo(fort.id);
  const st = app.stampOf(fort.id);
  const district = DATA.districts.find((d) => d.id === fort.district);
  const gps = useLocate(s);
  const [res, setRes] = useState<{ fix: Fix; check: StampCheck } | null>(null);
  const other = lang === 'mr' ? fort.en : fort.mr;

  async function check() {
    setRes(null);
    const fix = await gps.run();
    if (fix) setRes({ fix, check: checkStamp(fort, fix) });
  }

  // Google Maps link: on a phone it opens the Maps app, with directions from where you are.
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${fort.lat},${fort.lng}`;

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
          {gps.progress ? (
            <GpsWait s={s} progress={gps.progress} onStop={gps.stop} />
          ) : (
            <Pressable onPress={check} style={styles.primary} accessibilityRole="button">
              <Text style={styles.primaryText}>📍 {s.checkInButton}</Text>
            </Pressable>
          )}
          {gps.error && <Text style={styles.err}>{gps.error}</Text>}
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

      <HistoryCard s={s} lang={lang} info={info} />
      <PanoCard s={s} fort={fort} info={info} onPano={onPano} />

      <View style={styles.links}>
        <Pressable onPress={() => openLink(mapUrl)} style={styles.secondary} accessibilityRole="link">
          <Text style={styles.secondaryText}>{s.openMap}</Text>
        </Pressable>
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
