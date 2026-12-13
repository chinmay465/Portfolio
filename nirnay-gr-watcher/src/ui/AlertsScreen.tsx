import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { alertHits } from '../core/match';
import { baseDepartment } from '../core/text';
import { TOPICS } from '../core/topics';
import type { Gr } from '../core/types';
import { disableNotifications, enableNotifications, notificationsSupported } from '../data/background';
import { Chip } from './Chip';
import { GrCard } from './GrCard';
import type { Lang, Strings } from './i18n';
import { colors, ui } from './theme';
import type { Nirnay } from './useNirnay';

const SUGGESTED = ['DA', 'बदली', 'पदभरती', 'निवृत्तीवेतन', 'शिक्षक', 'वेतन आयोग', 'सुट्टी', 'पदोन्नती'];

export function AlertsScreen({ app, s, lang, onOpen }: { app: Nirnay; s: Strings; lang: Lang; onOpen: (gr: Gr) => void }) {
  const { settings, setSettings } = app;
  const [draft, setDraft] = useState('');
  const [denied, setDenied] = useState(false);
  const [showDepts, setShowDepts] = useState(false);
  // The "New" marks compare against what was seen before this visit.
  const [seenBefore] = useState(settings.alertsSeenUpTo);
  const hits = useMemo(() => alertHits(app.feedItems, settings.rules), [app.feedItems, settings.rules]);

  useEffect(() => {
    const newest = hits[0]?.gr.firstSeen;
    if (newest && newest > settings.alertsSeenUpTo) setSettings((x) => ({ ...x, alertsSeenUpTo: newest }));
  }, [hits, settings.alertsSeenUpTo, setSettings]);

  const departments = useMemo(
    () => [...new Set([...settings.rules.departments, ...app.feedItems.map((g) => baseDepartment(g.department))])].sort(),
    [app.feedItems, settings.rules.departments],
  );

  const setKeywords = (keywords: string[]) => setSettings((x) => ({ ...x, rules: { ...x.rules, keywords } }));
  const addKeyword = (k: string) => {
    const kw = k.trim();
    if (kw && !settings.rules.keywords.some((x) => x.toLowerCase() === kw.toLowerCase())) setKeywords([...settings.rules.keywords, kw]);
    setDraft('');
  };
  const toggleDept = (d: string) =>
    setSettings((x) => ({
      ...x,
      rules: { ...x.rules, departments: x.rules.departments.includes(d) ? x.rules.departments.filter((y) => y !== d) : [...x.rules.departments, d] },
    }));
  const toggleNotify = async (on: boolean) => {
    if (on) {
      const ok = await enableNotifications();
      setDenied(!ok);
      if (ok) setSettings((x) => ({ ...x, notify: true, notifiedUpTo: hits[0]?.gr.firstSeen ?? x.notifiedUpTo }));
    } else {
      await disableNotifications();
      setSettings((x) => ({ ...x, notify: false }));
    }
  };
  const label = (kw: string) => {
    const t = TOPICS.find((x) => x.en.toLowerCase() === kw.toLowerCase());
    return t && lang === 'mr' ? `${kw} (${t.mr})` : kw;
  };

  const header = (
    <View style={styles.header}>
      <Text style={ui.h2}>{s.keywords}</Text>
      <View style={ui.chipRow}>
        {settings.rules.keywords.map((kw) => (
          <Chip key={kw} label={`${label(kw)}  ✕`} on onPress={() => setKeywords(settings.rules.keywords.filter((x) => x !== kw))} hint={s.remove} />
        ))}
      </View>
      <View style={styles.addRow}>
        <TextInput
          style={[ui.input, styles.grow]}
          value={draft}
          onChangeText={setDraft}
          placeholder={s.addKeyword}
          accessibilityLabel={s.addKeyword}
          onSubmitEditing={() => addKeyword(draft)}
          returnKeyType="done"
        />
        <Pressable style={ui.button} onPress={() => addKeyword(draft)} accessibilityRole="button">
          <Text style={ui.buttonText}>{s.add}</Text>
        </Pressable>
      </View>
      <Text style={[ui.muted, styles.small]}>{s.suggestions}</Text>
      <View style={ui.chipRow}>
        {SUGGESTED.filter((k) => !settings.rules.keywords.includes(k)).map((k) => (
          <Chip key={k} label={`+ ${k}`} onPress={() => addKeyword(k)} />
        ))}
      </View>

      <Pressable onPress={() => setShowDepts(!showDepts)} accessibilityRole="button" accessibilityState={{ expanded: showDepts }}>
        <Text style={ui.h2}>
          {s.watchDepartments} ({settings.rules.departments.length}) {showDepts ? '▴' : '▾'}
        </Text>
      </Pressable>
      {showDepts ? (
        <View style={ui.chipRow}>
          {departments.map((d) => (
            <Chip key={d} label={d} on={settings.rules.departments.includes(d)} onPress={() => toggleDept(d)} />
          ))}
        </View>
      ) : null}

      <Text style={ui.h2}>{s.notifyTitle}</Text>
      {notificationsSupported ? (
        <View style={styles.notify}>
          <Text style={[ui.muted, styles.grow]}>{denied ? s.notifyDenied : settings.notify ? s.notifyOn : s.notifyOff}</Text>
          <Switch value={settings.notify} onValueChange={toggleNotify} accessibilityLabel={s.notifyTitle} trackColor={{ true: colors.accent }} />
        </View>
      ) : (
        <Text style={ui.muted}>{s.notifyWeb}</Text>
      )}

      <Text style={ui.h2}>
        {s.matches} ({hits.length})
      </Text>
    </View>
  );

  return (
    <FlatList
      style={ui.screen}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      data={hits}
      keyExtractor={(h) => h.gr.code}
      ListHeaderComponent={header}
      ListEmptyComponent={<Text style={[ui.muted, ui.pad]}>{s.noAlertMatches}</Text>}
      renderItem={({ item }) => (
        <GrCard gr={item.gr} lang={lang} s={s} reasons={item.reasons} isNew={item.gr.firstSeen > seenBefore} showDate onPress={() => onOpen(item.gr)} />
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 24, maxWidth: 760, width: '100%', alignSelf: 'center' },
  header: { paddingHorizontal: 16, paddingTop: 4 },
  addRow: { flexDirection: 'row', gap: 8, marginTop: 12, marginBottom: 10 },
  grow: { flex: 1 },
  small: { marginBottom: 8 },
  notify: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
