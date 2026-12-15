import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { decodePassport, MAX_NAME, passportLink } from '../core/friendCode';
import { leaderboard, rankFor } from '../core/passport';
import { shareText } from './share';
import { formatDate, type Strings } from './i18n';
import { colors, radius } from './theme';
import type { Gad } from './useGad';

export function FriendsScreen({ app, s }: { app: Gad; s: Strings }) {
  const { lang, saved, stampedIds } = app;
  const [paste, setPaste] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const link = passportLink(app.code);
  const rows = leaderboard(saved.name || s.you, stampedIds, saved.friends);

  function add() {
    const p = decodePassport(paste);
    if (!p) {
      setNote(s.badCode);
      return;
    }
    app.addFriend({ name: p.name, fortIds: p.fortIds, asOf: p.asOf, addedAt: new Date().toISOString() });
    setPaste('');
    setNote(s.added(p.name));
  }

  async function copy() {
    await Clipboard.setStringAsync(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.label}>{s.yourName}</Text>
        <TextInput
          value={saved.name}
          onChangeText={(t) => app.setName(t.slice(0, MAX_NAME))}
          placeholder={s.namePlaceholder}
          placeholderTextColor={colors.stone}
          style={styles.input}
          accessibilityLabel={s.yourName}
        />
        <Text style={[styles.label, { marginTop: 8 }]}>{s.yourCode}</Text>
        <Text style={styles.code} selectable numberOfLines={2}>
          {app.code}
        </Text>
        <View style={styles.row}>
          <Pressable
            onPress={() => shareText(`${s.invite(saved.name || s.you, stampedIds.size)}\n${link}`, link)}
            style={styles.primary}
            accessibilityRole="button"
          >
            <Text style={styles.primaryText}>{s.shareCode}</Text>
          </Pressable>
          <Pressable onPress={copy} style={styles.secondary} accessibilityRole="button">
            <Text style={styles.secondaryText}>{copied ? s.copied : s.copyCode}</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.title} accessibilityRole="header">
          {s.addFriend}
        </Text>
        <Text style={styles.help}>{s.addFriendHelp}</Text>
        <TextInput
          value={paste}
          onChangeText={(t) => {
            setPaste(t);
            setNote(null);
          }}
          placeholder="https://gad-passport.onrender.com/?f=GP1…"
          placeholderTextColor={colors.stone}
          style={styles.input}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel={s.addFriend}
        />
        <Pressable onPress={add} style={[styles.primary, { alignSelf: 'flex-start' }]} accessibilityRole="button">
          <Text style={styles.primaryText}>{s.add}</Text>
        </Pressable>
        {note && <Text style={styles.note}>{note}</Text>}
      </View>

      <View style={styles.card}>
        <Text style={styles.title} accessibilityRole="header">
          {s.leaderboard}
        </Text>
        {rows.map((r, i) => {
          const rank = rankFor(r.count).rank;
          return (
            <View key={`${r.name}-${i}`} style={[styles.lbRow, r.me && styles.me]}>
              <Text style={styles.pos}>{i + 1}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.lbName} numberOfLines={1}>
                  {r.me ? `${r.name} (${s.you})` : r.name}
                </Text>
                <Text style={styles.lbMeta}>
                  {lang === 'mr' ? rank.mr : rank.en}
                  {!r.me && r.asOf ? ` · ${s.asOf(formatDate(r.asOf, lang))} · ${s.together(r.shared)}` : ''}
                </Text>
              </View>
              <Text style={styles.lbCount}>
                {r.count} <Text style={styles.lbMeta}>{s.forts}</Text>
              </Text>
              {!r.me && (
                <Pressable
                  onPress={() => app.removeFriend(r.name)}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.remove} ${r.name}`}
                  hitSlop={8}
                >
                  <Text style={styles.remove}>✕</Text>
                </Pressable>
              )}
            </View>
          );
        })}
        <Text style={styles.help}>{s.trustNote}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, borderWidth: 1, borderColor: colors.line, gap: 8 },
  title: { fontSize: 18, fontWeight: '800', color: colors.ink },
  label: { fontSize: 13, fontWeight: '700', color: colors.muted },
  help: { fontSize: 14, color: colors.muted, lineHeight: 20 },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: '#fff',
  },
  code: { fontFamily: 'monospace', fontSize: 12, color: colors.ink },
  row: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginTop: 4 },
  primary: { backgroundColor: colors.saffron, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 11 },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  secondary: { borderWidth: 1, borderColor: colors.saffron, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 10 },
  secondaryText: { color: colors.saffron, fontWeight: '700', fontSize: 15 },
  note: { fontSize: 14, color: colors.ink, fontWeight: '600' },
  lbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  me: { backgroundColor: colors.saffronSoft, borderRadius: radius.sm, paddingHorizontal: 6 },
  pos: { width: 22, fontSize: 16, fontWeight: '800', color: colors.saffron, textAlign: 'center' },
  lbName: { fontSize: 15, fontWeight: '700', color: colors.ink },
  lbMeta: { fontSize: 12, color: colors.muted, fontWeight: '400' },
  lbCount: { fontSize: 18, fontWeight: '800', color: colors.stamp },
  remove: { fontSize: 16, color: colors.stone, paddingHorizontal: 4 },
});
