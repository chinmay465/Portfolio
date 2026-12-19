import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { decodePassport, type Passport } from './src/core/friendCode';
import type { Fort } from './src/core/types';
import { AboutScreen } from './src/ui/AboutScreen';
import { DetailScreen } from './src/ui/DetailScreen';
import { FriendsScreen } from './src/ui/FriendsScreen';
import { STRINGS } from './src/ui/i18n';
import type { Pano } from './src/ui/panoHtml';
import { PanoScreen } from './src/ui/PanoScreen';
import { PassportScreen } from './src/ui/PassportScreen';
import { ShareCard } from './src/ui/ShareCard';
import { StampScreen } from './src/ui/StampScreen';
import { colors, radius } from './src/ui/theme';
import { useGad } from './src/ui/useGad';

type Tab = 'passport' | 'stamp' | 'friends';
type Overlay =
  | { kind: 'fort'; fort: Fort }
  | { kind: 'pano'; fort: Fort; pano: Pano }
  | { kind: 'share' }
  | { kind: 'about' }
  | null;
const TABS: Tab[] = ['passport', 'stamp', 'friends'];
const ICONS: Record<Tab, string> = { passport: '🏰', stamp: '📍', friends: '👥' };

export default function App() {
  const app = useGad();
  const s = STRINGS[app.lang];
  const [tab, setTab] = useState<Tab>('passport');
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [invite, setInvite] = useState<Passport | null>(null);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!overlay) return false;
      setOverlay(overlay.kind === 'pano' ? { kind: 'fort', fort: overlay.fort } : null);
      return true;
    });
    return () => sub.remove();
  }, [overlay]);

  // A friend's link (…/?f=CODE) opened the app: offer to add them.
  useEffect(() => {
    const read = (url: string | null) => {
      if (!url) return;
      const p = decodePassport(url);
      if (p) setInvite(p);
    };
    Linking.getInitialURL().then(read);
    const sub = Linking.addEventListener('url', (e) => read(e.url));
    return () => sub.remove();
  }, []);

  function acceptInvite() {
    if (invite) {
      app.addFriend({ name: invite.name, fortIds: invite.fortIds, asOf: invite.asOf, addedAt: new Date().toISOString() });
      setTab('friends');
    }
    closeInvite();
  }
  function closeInvite() {
    setInvite(null);
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.history.replaceState(null, '', '/');
  }

  if (!app.ready) return <View style={styles.root} />;

  const label: Record<Tab, string> = { passport: s.passport, stamp: s.checkIn, friends: s.friends };

  let body;
  if (overlay?.kind === 'fort') {
    const fort = overlay.fort;
    body = (
      <DetailScreen
        key={fort.id}
        app={app}
        s={s}
        fort={fort}
        onClose={() => setOverlay(null)}
        onPano={(pano) => setOverlay({ kind: 'pano', fort, pano })}
      />
    );
  } else if (overlay?.kind === 'pano') {
    const fort = overlay.fort;
    body = <PanoScreen app={app} s={s} fort={fort} pano={overlay.pano} onClose={() => setOverlay({ kind: 'fort', fort })} />;
  }
  else if (overlay?.kind === 'share') body = <ShareCard app={app} s={s} onClose={() => setOverlay(null)} />;
  else if (overlay?.kind === 'about') body = <AboutScreen app={app} s={s} onClose={() => setOverlay(null)} />;
  else if (tab === 'passport')
    body = (
      <PassportScreen
        app={app}
        s={s}
        onOpen={(fort) => setOverlay({ kind: 'fort', fort })}
        onShare={() => setOverlay({ kind: 'share' })}
      />
    );
  else if (tab === 'stamp') body = <StampScreen app={app} s={s} onOpen={(fort) => setOverlay({ kind: 'fort', fort })} />;
  else body = <FriendsScreen app={app} s={s} />;

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title} accessibilityRole="header">
              {s.appName}
            </Text>
            <Text style={styles.tagline} numberOfLines={1}>
              {s.tagline}
            </Text>
          </View>
          <Pressable
            onPress={() => setOverlay({ kind: 'about' })}
            style={styles.headBtn}
            accessibilityRole="button"
            accessibilityLabel={s.about}
          >
            <Text style={styles.headBtnText}>ⓘ</Text>
          </Pressable>
          <Pressable
            onPress={() => app.setLang(app.lang === 'mr' ? 'en' : 'mr')}
            style={styles.headBtn}
            accessibilityRole="button"
          >
            <Text style={styles.headBtnText}>{s.langToggle}</Text>
          </Pressable>
        </View>

        {invite && (
          <View style={styles.invite}>
            <Text style={styles.inviteText}>{s.friendLinkTitle(invite.name, invite.fortIds.length)}</Text>
            <View style={styles.inviteRow}>
              <Pressable onPress={acceptInvite} style={styles.inviteYes} accessibilityRole="button">
                <Text style={styles.inviteYesText}>{s.add}</Text>
              </Pressable>
              <Pressable onPress={closeInvite} accessibilityRole="button" style={styles.inviteNo}>
                <Text style={styles.inviteNoText}>{s.cancel}</Text>
              </Pressable>
            </View>
          </View>
        )}

        <View style={styles.body}>{body}</View>

        <SafeAreaView edges={['bottom']} style={styles.tabs} accessibilityRole="tablist">
          {TABS.map((t) => {
            const on = !overlay && tab === t;
            return (
              <Pressable
                key={t}
                onPress={() => {
                  setOverlay(null);
                  setTab(t);
                }}
                style={styles.tab}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={label[t]}
              >
                <Text style={styles.tabIcon}>{ICONS[t]}</Text>
                <Text style={[styles.tabLabel, on && styles.tabLabelOn]}>{label[t]}</Text>
              </Pressable>
            );
          })}
        </SafeAreaView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  title: { fontSize: 22, fontWeight: '900', color: colors.saffron },
  tagline: { fontSize: 12, color: colors.muted },
  headBtn: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: colors.card,
  },
  headBtnText: { fontSize: 14, color: colors.ink, fontWeight: '600' },
  invite: { backgroundColor: colors.saffronSoft, padding: 14, gap: 10 },
  inviteText: { fontSize: 15, fontWeight: '700', color: colors.ink },
  inviteRow: { flexDirection: 'row', gap: 12 },
  inviteYes: { backgroundColor: colors.saffron, borderRadius: radius.md, paddingHorizontal: 18, paddingVertical: 9 },
  inviteYesText: { color: '#fff', fontWeight: '700' },
  inviteNo: { paddingHorizontal: 12, paddingVertical: 9 },
  inviteNoText: { color: colors.saffron, fontWeight: '700' },
  body: { flex: 1 },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.card },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  tabIcon: { fontSize: 20 },
  tabLabel: { fontSize: 12, color: colors.muted, marginTop: 2 },
  tabLabelOn: { color: colors.saffron, fontWeight: '800' },
});
