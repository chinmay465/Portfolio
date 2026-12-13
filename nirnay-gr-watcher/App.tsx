import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { alertHits } from './src/core/match';
import type { Gr } from './src/core/types';
import { AlertsScreen } from './src/ui/AlertsScreen';
import { DetailScreen } from './src/ui/DetailScreen';
import { FeedScreen } from './src/ui/FeedScreen';
import { STRINGS } from './src/ui/i18n';
import { SavedScreen } from './src/ui/SavedScreen';
import { SearchScreen } from './src/ui/SearchScreen';
import { colors } from './src/ui/theme';
import { useNirnay } from './src/ui/useNirnay';

type Tab = 'feed' | 'search' | 'alerts' | 'saved';
const TABS: Tab[] = ['feed', 'search', 'alerts', 'saved'];
const ICONS: Record<Tab, string> = { feed: '☰', search: '⌕', alerts: '🔔', saved: '★' };

export default function App() {
  const app = useNirnay();
  const [tab, setTab] = useState<Tab>('feed');
  const [open, setOpen] = useState<Gr | null>(null);
  const lang = app.settings.lang;
  const s = STRINGS[lang];

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!open) return false;
      setOpen(null);
      return true;
    });
    return () => sub.remove();
  }, [open]);

  const unseen = useMemo(
    () => alertHits(app.feedItems, app.settings.rules, app.settings.alertsSeenUpTo || undefined).length,
    [app.feedItems, app.settings.rules, app.settings.alertsSeenUpTo],
  );

  const label: Record<Tab, string> = { feed: s.feed, search: s.search, alerts: s.alerts, saved: s.saved };
  const props = { app, s, lang, onOpen: setOpen };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <View style={styles.brand}>
            <Text style={styles.title} accessibilityRole="header">
              {s.appName}
            </Text>
            <Text style={styles.tagline} numberOfLines={1}>
              {s.tagline}
            </Text>
          </View>
          <Pressable
            onPress={() => app.setSettings((x) => ({ ...x, lang: x.lang === 'mr' ? 'en' : 'mr' }))}
            style={styles.lang}
            accessibilityRole="button"
            accessibilityLabel={lang === 'mr' ? 'Switch to English' : 'मराठीत पाहा'}
          >
            <Text style={styles.langText}>{s.language}</Text>
          </Pressable>
        </View>

        <View style={styles.body}>
          {open ? (
            <DetailScreen
              gr={open}
              lang={lang}
              s={s}
              saved={app.saved.some((g) => g.code === open.code)}
              onToggleSave={() => app.toggleSaved(open)}
              onBack={() => setOpen(null)}
            />
          ) : tab === 'feed' ? (
            <FeedScreen {...props} />
          ) : tab === 'search' ? (
            <SearchScreen {...props} />
          ) : tab === 'alerts' ? (
            <AlertsScreen {...props} />
          ) : (
            <SavedScreen saved={app.saved} s={s} lang={lang} onOpen={setOpen} />
          )}
        </View>

        <SafeAreaView edges={['bottom']} style={styles.tabBar}>
          <View style={styles.tabs} accessibilityRole="tablist">
            {TABS.map((t) => {
              const on = tab === t && !open;
              return (
                <Pressable
                  key={t}
                  style={styles.tab}
                  onPress={() => {
                    setOpen(null);
                    setTab(t);
                  }}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={t === 'alerts' && unseen ? `${label[t]}, ${unseen}` : label[t]}
                >
                  <Text style={[styles.tabIcon, on && styles.tabOn]}>{ICONS[t]}</Text>
                  <Text style={[styles.tabText, on && styles.tabOn]}>{label[t]}</Text>
                  {t === 'alerts' && unseen > 0 ? <Text style={styles.badge}>{unseen > 99 ? '99+' : unseen}</Text> : null}
                </Pressable>
              );
            })}
          </View>
        </SafeAreaView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.line, backgroundColor: colors.card, gap: 12 },
  brand: { flex: 1 },
  title: { fontSize: 22, fontWeight: '800', color: colors.accent },
  tagline: { fontSize: 12, color: colors.muted },
  lang: { borderWidth: 1, borderColor: colors.accent, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  langText: { color: colors.accent, fontWeight: '600', fontSize: 13 },
  body: { flex: 1 },
  tabBar: { backgroundColor: colors.card, borderTopWidth: 1, borderColor: colors.line },
  tabs: { flexDirection: 'row', maxWidth: 760, width: '100%', alignSelf: 'center' },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  tabIcon: { fontSize: 18, color: colors.muted },
  tabText: { fontSize: 12, color: colors.muted, marginTop: 2 },
  tabOn: { color: colors.accent, fontWeight: '700' },
  badge: { position: 'absolute', top: 4, right: '28%', backgroundColor: colors.accent, color: '#FFFFFF', fontSize: 10, fontWeight: '700', paddingHorizontal: 5, borderRadius: 8, overflow: 'hidden' },
});
