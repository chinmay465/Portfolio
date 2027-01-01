import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NivantAudio } from '../../modules/nivant-audio';
import { timeLeft } from '../core/player';
import { Button } from './Button';
import type { Strings } from './i18n';
import { colors, radius } from './theme';
import type { Exporter } from './useExport';

export function ExportPanel({ s, exporter }: { s: Strings; exporter: Exporter }) {
  const { state } = exporter;
  // The uri whose Open or Share failed, so the note doesn't carry over to the next copy.
  const [stuck, setStuck] = useState<string | null>(null);
  if (state.status === 'idle') return null;

  if (state.status === 'running') {
    const percent = Math.round(state.progress * 100);
    const left = timeLeft(state.secondsLeft);
    return (
      <View style={styles.card}>
        <Text style={styles.title}>{s.saving}</Text>
        <Text style={styles.name} numberOfLines={2}>
          {state.name}
        </Text>
        <View style={styles.progressRow}>
          <View
            style={styles.track}
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: percent }}
            aria-valuenow={percent}
          >
            <View style={[styles.fill, { width: `${percent}%` }]} />
          </View>
          <Text style={styles.percent}>{percent}%</Text>
        </View>
        <Text style={styles.name}>
          {left.kind === 'about' ? s.timeLeft(left.hours, left.minutes) : left.kind === 'soon' ? s.underAMinute : s.timeUnknown}
        </Text>
        <Text style={styles.help}>{s.background}</Text>
        <Button label={s.cancel} onPress={exporter.cancel} kind="secondary" />
      </View>
    );
  }

  if (state.status === 'done') {
    const { uri } = state;
    const use = (action: (uri: string) => Promise<void>) => () => {
      setStuck(null);
      action(uri).catch(() => setStuck(uri));
    };
    return (
      <View style={[styles.card, styles.done]} accessibilityLiveRegion="polite">
        <Text style={styles.title}>✓ {s.saved}</Text>
        <Text style={styles.name}>{state.name}</Text>
        <Text style={styles.help}>
          {s.savedTo(state.folder)} · {s.took(Math.floor(state.seconds / 60), Math.round(state.seconds % 60))} ·{' '}
          {s.models.names[state.model]}
        </Text>
        {stuck === uri && <Text style={styles.warn}>{s.cantOpen}</Text>}
        <View style={styles.row}>
          <Button label={s.open} onPress={use((u) => NivantAudio.openSaved(u))} />
          <Button label={s.share} onPress={use((u) => NivantAudio.shareSaved(u))} kind="secondary" />
          <Button label={s.dismiss} onPress={exporter.dismiss} kind="plain" />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.card, styles.failed]} accessibilityLiveRegion="polite">
      <Text style={styles.title}>{s.failedTitle}</Text>
      <Text style={styles.name} numberOfLines={2}>
        {state.name}
      </Text>
      <Text style={styles.warn}>{s.errors[state.code] ?? s.errors.failed}</Text>
      {/* For a screenshot: what exactly went wrong. */}
      {!!state.detail && (
        <Text style={styles.detail} selectable>
          {state.detail}
        </Text>
      )}
      <Button label={s.dismiss} onPress={exporter.dismiss} kind="secondary" />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 8 },
  done: { borderColor: colors.accent },
  failed: { borderColor: colors.danger },
  title: { fontSize: 17, fontWeight: '800', color: colors.ink },
  name: { fontSize: 15, color: colors.ink },
  help: { fontSize: 14, lineHeight: 20, color: colors.muted },
  warn: { fontSize: 14, lineHeight: 20, color: colors.danger },
  detail: { fontSize: 12, lineHeight: 17, color: colors.muted },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: 10, backgroundColor: colors.accent },
  percent: { minWidth: 44, textAlign: 'right', fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
});
