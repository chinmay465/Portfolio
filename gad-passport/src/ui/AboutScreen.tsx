import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { decodeBackup, encodeBackup } from '../core/backup';
import { openLink } from './openLink';
import type { Strings } from './i18n';
import { colors, radius } from './theme';
import { DATA, type Gad } from './useGad';

export function AboutScreen({ app, s, onClose }: { app: Gad; s: Strings; onClose: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Pressable onPress={onClose} accessibilityRole="button" style={styles.back}>
        <Text style={styles.backText}>{s.back}</Text>
      </Pressable>
      <View style={styles.card}>
        <Text style={styles.title} accessibilityRole="header">
          {s.aboutTitle}
        </Text>
        <Text style={styles.body}>{s.aboutBody}</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.title} accessibilityRole="header">
          {s.dataTitle}
        </Text>
        <Text style={styles.body}>{s.dataBody}</Text>
        <Text style={styles.body}>{s.dataLimits}</Text>
        <Text style={styles.meta}>
          {DATA.forts.length} · {DATA.version}
        </Text>
        <View style={styles.row}>
          <Pressable onPress={() => openLink('https://www.openstreetmap.org/copyright')} accessibilityRole="link">
            <Text style={styles.link}>© OpenStreetMap</Text>
          </Pressable>
          <Pressable onPress={() => openLink('https://www.wikidata.org/')} accessibilityRole="link">
            <Text style={styles.link}>Wikidata</Text>
          </Pressable>
        </View>
      </View>
      <BackupCard app={app} s={s} />
      <View style={styles.card}>
        {!confirm ? (
          <Pressable onPress={() => setConfirm(true)} accessibilityRole="button">
            <Text style={styles.danger}>{s.resetAll}</Text>
          </Pressable>
        ) : (
          <View style={{ gap: 10 }}>
            <Text style={styles.body}>{s.resetConfirm}</Text>
            <View style={styles.row}>
              <Pressable
                onPress={() => {
                  app.clearStamps();
                  setConfirm(false);
                }}
                accessibilityRole="button"
              >
                <Text style={styles.danger}>{s.yes}</Text>
              </Pressable>
              <Pressable onPress={() => setConfirm(false)} accessibilityRole="button">
                <Text style={styles.link}>{s.cancel}</Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const canShare = Platform.OS !== 'web' || (typeof navigator !== 'undefined' && typeof navigator.share === 'function');

function BackupCard({ app, s }: { app: Gad; s: Strings }) {
  const [paste, setPaste] = useState('');
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const code = () => encodeBackup(app.saved);

  async function copy() {
    await Clipboard.setStringAsync(code());
    setNote({ text: s.backupCopied });
  }
  async function send() {
    try {
      await Share.share({ message: code() });
    } catch {
      await copy();
    }
  }
  function restore() {
    const b = decodeBackup(paste);
    if (!b) return setNote({ text: s.restoreBad, bad: true });
    setNote({ text: s.restoreDone(app.restore(b)) });
    setPaste('');
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">
        {s.backupTitle}
      </Text>
      <Text style={styles.body}>{s.backupBody}</Text>
      <View style={styles.row}>
        <Pressable onPress={copy} accessibilityRole="button">
          <Text style={styles.link}>{s.backupCopy}</Text>
        </Pressable>
        {canShare && (
          <Pressable onPress={send} accessibilityRole="button">
            <Text style={styles.link}>{s.backupShare}</Text>
          </Pressable>
        )}
      </View>
      <TextInput
        value={paste}
        onChangeText={setPaste}
        placeholder={s.restorePlaceholder}
        placeholderTextColor={colors.muted}
        style={styles.input}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel={s.restorePlaceholder}
      />
      <Pressable
        onPress={restore}
        disabled={!paste.trim()}
        style={[styles.button, !paste.trim() && { opacity: 0.5 }]}
        accessibilityRole="button"
      >
        <Text style={styles.buttonText}>{s.restoreButton}</Text>
      </Pressable>
      {note && (
        <Text style={note.bad ? styles.danger : styles.body} accessibilityLiveRegion="polite">
          {note.text}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.bg,
  },
  button: { backgroundColor: colors.saffron, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  wrap: { padding: 16, gap: 12, paddingBottom: 40 },
  back: { alignSelf: 'flex-start', paddingVertical: 6 },
  backText: { fontSize: 16, color: colors.saffron, fontWeight: '700' },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, borderWidth: 1, borderColor: colors.line, gap: 10 },
  title: { fontSize: 18, fontWeight: '800', color: colors.ink },
  body: { fontSize: 15, color: colors.ink, lineHeight: 22 },
  meta: { fontSize: 12, color: colors.muted },
  row: { flexDirection: 'row', gap: 18, flexWrap: 'wrap' },
  link: { color: colors.saffron, fontWeight: '700', fontSize: 15 },
  danger: { color: colors.stamp, fontWeight: '700', fontSize: 15 },
});
