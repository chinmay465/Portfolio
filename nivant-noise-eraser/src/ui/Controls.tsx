import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { CleanSettings } from '../../modules/nivant-audio';
import { BOOST, PLAY_MODELS, presetOf, PRESETS, SAVE_MODELS, STRENGTH } from '../core/settings';
import type { Strings } from './i18n';
import { Slider } from './Slider';
import { colors, radius, TOUCH } from './theme';

interface Props {
  s: Strings;
  settings: CleanSettings;
  onChange: (patch: Partial<CleanSettings>) => void;
  onDragging: (dragging: boolean) => void;
}

function Models<T extends string>({ title, note, models, names, chosen, onChoose }: {
  title: string;
  note: string;
  models: T[];
  names: Record<T, string>;
  chosen: T;
  onChoose: (model: T) => void;
}) {
  return (
    <View style={styles.models}>
      <Text style={styles.label}>{title}</Text>
      <View style={styles.presets} accessibilityRole="radiogroup" accessibilityLabel={title}>
        {models.map((m) => {
          const on = chosen === m;
          return (
            <Pressable
              key={m}
              onPress={() => onChoose(m)}
              style={[styles.preset, on && styles.presetOn]}
              accessibilityRole="radio"
              accessibilityLabel={`${title}: ${names[m]}`}
              accessibilityState={{ checked: on }}
              aria-checked={on}
            >
              <Text style={[styles.presetText, on && styles.presetTextOn]}>{names[m]}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.note}>{note}</Text>
    </View>
  );
}

export function Controls({ s, settings, onChange, onDragging }: Props) {
  const preset = presetOf(settings);
  const actionLabels = { increase: s.increase, decrease: s.decrease };
  const strength = `${settings.strength}%`;
  const boost = `+${settings.voiceBoostDb} dB`;

  return (
    <View style={styles.wrap}>
      <View style={styles.segment} accessibilityRole="radiogroup" accessibilityLabel={s.sound}>
        {[false, true].map((enabled) => {
          const on = settings.enabled === enabled;
          return (
            <Pressable
              key={String(enabled)}
              onPress={() => onChange({ enabled })}
              style={[styles.option, on && styles.optionOn]}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              aria-checked={on}
            >
              <Text style={[styles.optionText, on && styles.onText]}>{enabled ? s.cleaned : s.original}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.card}>
        <View style={styles.labelRow}>
          <Text style={styles.label}>{s.strength}</Text>
          <Text style={styles.value}>{strength}</Text>
        </View>
        <Slider
          {...STRENGTH}
          step={1}
          value={settings.strength}
          onChange={(v) => onChange({ strength: v })}
          label={s.strength}
          valueText={strength}
          actionLabels={actionLabels}
          onDragging={onDragging}
        />
        <View style={styles.labelRow}>
          <Text style={styles.label}>{s.boost}</Text>
          <Text style={styles.value}>{boost}</Text>
        </View>
        <Slider
          {...BOOST}
          step={1}
          value={settings.voiceBoostDb}
          onChange={(v) => onChange({ voiceBoostDb: v })}
          label={s.boost}
          valueText={boost}
          actionLabels={actionLabels}
          onDragging={onDragging}
        />
        <View style={styles.presets}>
          {PRESETS.map((p) => {
            const on = preset === p.id;
            return (
              <Pressable
                key={p.id}
                onPress={() => onChange({ strength: p.strength, voiceBoostDb: p.voiceBoostDb })}
                style={[styles.preset, on && styles.presetOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                aria-pressed={on}
              >
                <Text style={[styles.presetText, on && styles.presetTextOn]}>{s.presets[p.id]}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.note}>{s.musicNote}</Text>
      </View>

      <View style={styles.card}>
        <Models
          title={s.models.playing}
          note={s.models.playNote[settings.playModel]}
          models={PLAY_MODELS}
          names={s.models.names}
          chosen={settings.playModel}
          onChoose={(playModel) => onChange({ playModel })}
        />
        <Models
          title={s.models.saving}
          note={s.models.saveNote[settings.saveModel]}
          models={SAVE_MODELS}
          names={s.models.names}
          chosen={settings.saveModel}
          onChoose={(saveModel) => onChange({ saveModel })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  segment: {
    flexDirection: 'row',
    padding: 4,
    gap: 4,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  option: { flex: 1, minHeight: TOUCH, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  optionOn: { backgroundColor: colors.accent },
  optionText: { fontSize: 16, fontWeight: '700', color: colors.muted },
  onText: { color: colors.onAccent },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 4 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  label: { flexShrink: 1, fontSize: 15, fontWeight: '700', color: colors.ink },
  value: { fontSize: 15, fontWeight: '700', color: colors.accent, fontVariant: ['tabular-nums'] },
  presets: { flexDirection: 'row', gap: 8, marginTop: 6 },
  preset: {
    flex: 1,
    minHeight: TOUCH,
    paddingHorizontal: 4,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetOn: { borderColor: colors.accent, borderWidth: 2 },
  presetText: { fontSize: 14, fontWeight: '600', color: colors.ink, textAlign: 'center' },
  presetTextOn: { color: colors.accent, fontWeight: '800' },
  models: { marginBottom: 10 },
  note: { fontSize: 13, lineHeight: 19, color: colors.muted, marginTop: 8 },
});
