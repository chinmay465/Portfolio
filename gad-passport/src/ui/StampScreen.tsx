import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { bestCheck, formatDistance, nearest, type StampCheck } from '../core/geo';
import { districtName, fortName } from '../core/passport';
import type { Fix, Fort } from '../core/types';
import type { GpsProgress } from '../data/location';
import type { Strings } from './i18n';
import { colors, radius } from './theme';
import { useLocate } from './useLocate';
import { DATA, type Gad } from './useGad';

interface Props {
  app: Gad;
  s: Strings;
  onOpen: (f: Fort) => void;
}

type State = { kind: 'idle' } | { kind: 'done'; fix: Fix; check: StampCheck | null };

export function reasonText(s: Strings, c: StampCheck): string {
  if (c.ok) return s.stamped;
  if (c.reason === 'far') return s.reasons.far(formatDistance(c.metres));
  return s.reasons[c.reason];
}

/** The GPS wait shown while a check runs: accuracy so far, seconds waited and a Stop button. */
export function GpsWait({ s, progress, onStop }: { s: Strings; progress: GpsProgress; onStop: () => void }) {
  return (
    <View style={styles.wait} accessibilityLiveRegion="polite">
      <ActivityIndicator color={colors.saffron} />
      <Text style={styles.waitText}>{s.waitingGps(progress.accuracy, progress.seconds)}</Text>
      <Pressable onPress={onStop} style={styles.stop} accessibilityRole="button">
        <Text style={styles.stopText}>{s.stop}</Text>
      </Pressable>
    </View>
  );
}

export function StampScreen({ app, s, onOpen }: Props) {
  const { lang } = app;
  const [state, setState] = useState<State>({ kind: 'idle' });
  const gps = useLocate(s);
  const [justStamped, setJustStamped] = useState<string | null>(null);

  async function check() {
    setState({ kind: 'idle' });
    setJustStamped(null);
    const fix = await gps.run();
    if (fix) setState({ kind: 'done', fix, check: bestCheck(DATA.forts, fix) });
  }

  function doStamp(fort: Fort, fix: Fix) {
    app.stamp({ fortId: fort.id, at: new Date().toISOString(), lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy });
    setJustStamped(fort.id);
  }

  const near = state.kind === 'done' ? nearest(DATA.forts, state.fix.lat, state.fix.lng, 8) : [];

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <View style={styles.card}>
        <Text style={styles.title} accessibilityRole="header">
          {s.checkInTitle}
        </Text>
        <Text style={styles.help}>{s.checkInHelp}</Text>
        {gps.progress ? (
          <GpsWait s={s} progress={gps.progress} onStop={gps.stop} />
        ) : (
          <Pressable onPress={check} style={styles.button} accessibilityRole="button">
            <Text style={styles.buttonText}>📍 {s.checkInButton}</Text>
          </Pressable>
        )}
        {gps.error && <Text style={styles.error}>{gps.error}</Text>}
      </View>

      {state.kind === 'done' && state.check && (
        <ResultCard
          s={s}
          lang={lang}
          check={state.check}
          fix={state.fix}
          stamped={app.stampedIds.has(state.check.fort.id)}
          fresh={justStamped === state.check.fort.id}
          onStamp={() => doStamp(state.check!.fort, state.fix)}
          onOpen={onOpen}
        />
      )}

      {near.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.sub} accessibilityRole="header">
            {s.nearestForts}
          </Text>
          {near.map((n) => (
            <Pressable key={n.fort.id} onPress={() => onOpen(n.fort)} style={styles.nearRow} accessibilityRole="button">
              <Text style={styles.nearName} numberOfLines={1}>
                {app.stampedIds.has(n.fort.id) ? '✓ ' : ''}
                {fortName(n.fort, lang)}
              </Text>
              <Text style={styles.nearDist}>{formatDistance(n.metres)}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function ResultCard(props: {
  s: Strings;
  lang: Gad['lang'];
  check: StampCheck;
  fix: Fix;
  stamped: boolean;
  fresh: boolean;
  onStamp: () => void;
  onOpen: (f: Fort) => void;
}) {
  const { s, lang, check, fix, stamped, fresh, onStamp, onOpen } = props;
  const f = check.fort;
  const district = DATA.districts.find((d) => d.id === f.district);
  return (
    <View style={[styles.card, check.ok ? styles.okCard : styles.warnCard]}>
      <Pressable onPress={() => onOpen(f)} accessibilityRole="button">
        <Text style={styles.fort}>{fortName(f, lang)}</Text>
        {district && <Text style={styles.meta}>{districtName(district, lang)}</Text>}
      </Pressable>
      {fix.accuracy != null && <Text style={styles.meta}>{s.accuracy(fix.accuracy)}</Text>}
      {check.ok ? (
        stamped ? (
          <View style={styles.stampMark} accessibilityLiveRegion="polite">
            <Text style={styles.stampMarkText}>{fresh ? s.stamped : s.alreadyStamped}</Text>
          </View>
        ) : (
          <Pressable onPress={onStamp} style={[styles.button, styles.stampButton]} accessibilityRole="button">
            <Text style={styles.buttonText}>🏰 {s.stampNow}</Text>
          </Pressable>
        )
      ) : (
        <Text style={styles.reason}>{reasonText(s, check)}</Text>
      )}
      {f.approx && <Text style={styles.meta}>{s.approxNote}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, borderWidth: 1, borderColor: colors.line, gap: 8 },
  okCard: { backgroundColor: colors.okSoft, borderColor: colors.ok },
  warnCard: { backgroundColor: colors.warnSoft, borderColor: colors.line },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink },
  help: { fontSize: 15, color: colors.muted, lineHeight: 21 },
  button: {
    backgroundColor: colors.saffron,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  stampButton: { backgroundColor: colors.stamp },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  wait: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    marginTop: 6,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.saffronSoft,
  },
  waitText: { flex: 1, fontSize: 15, color: colors.ink, fontWeight: '600' },
  stop: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.saffron },
  stopText: { color: colors.saffron, fontSize: 15, fontWeight: '700' },
  error: { color: colors.stamp, fontSize: 14 },
  fort: { fontSize: 22, fontWeight: '800', color: colors.ink },
  meta: { fontSize: 13, color: colors.muted },
  reason: { fontSize: 15, color: colors.warn, fontWeight: '600' },
  stampMark: {
    alignSelf: 'flex-start',
    borderWidth: 3,
    borderColor: colors.stamp,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 6,
    transform: [{ rotate: '-6deg' }],
    marginTop: 6,
  },
  stampMarkText: { color: colors.stamp, fontSize: 20, fontWeight: '900' },
  sub: { fontSize: 17, fontWeight: '700', color: colors.ink },
  nearRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    gap: 10,
  },
  nearName: { fontSize: 15, color: colors.ink, flex: 1 },
  nearDist: { fontSize: 14, color: colors.muted },
});
