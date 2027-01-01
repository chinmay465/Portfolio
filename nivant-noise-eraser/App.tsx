import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { BackHandler, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AboutScreen } from './src/ui/AboutScreen';
import { HomeScreen } from './src/ui/HomeScreen';
import { STRINGS } from './src/ui/i18n';
import { PlayerScreen } from './src/ui/PlayerScreen';
import { colors } from './src/ui/theme';
import { useExport } from './src/ui/useExport';
import { useFullscreen } from './src/ui/useFullscreen';
import { useMedia } from './src/ui/useMedia';
import { usePrefs } from './src/ui/usePrefs';

export default function App() {
  const { prefs, setLang, change } = usePrefs();
  const { media, pick, close } = useMedia();
  const exporter = useExport();
  const { width, height } = useWindowDimensions();
  // About is reached from Home only, so the player is never torn down to show it.
  const [about, setAbout] = useState(false);
  const showAbout = about && !media;
  const inPlayer = media?.status === 'ready';
  const { pressed, change: setFull } = useFullscreen(inPlayer);
  const landscape = Platform.OS !== 'web' && width > height;
  const full = inPlayer && (pressed || landscape);

  // A file arriving through "Open with" closes About.
  if (about && media) setAbout(false);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (pressed) setFull(false);
      else if (showAbout) setAbout(false);
      else if (media) close();
      else return false;
      return true;
    });
    return () => sub.remove();
  }, [pressed, setFull, showAbout, media, close]);

  if (!prefs) return <View style={styles.root} />;
  const s = STRINGS[prefs.lang];
  const toggleLang = () => setLang(prefs.lang === 'mr' ? 'en' : 'mr');

  return (
    <SafeAreaProvider>
      <SafeAreaView
        style={[styles.root, full && styles.black]}
        edges={full ? ['left', 'right'] : ['top', 'left', 'right', 'bottom']}
      >
        <StatusBar style="light" hidden={full} />
        <View style={[styles.column, full && styles.wide]}>
          {media ? (
            <PlayerScreen
              s={s}
              media={media}
              full={full}
              fullPressed={pressed}
              onFullscreen={() => setFull(!pressed)}
              settings={prefs.settings}
              onChange={change}
              exporter={exporter}
              onBack={close}
              onOpen={pick}
              onLang={toggleLang}
            />
          ) : showAbout ? (
            <AboutScreen s={s} onBack={() => setAbout(false)} onLang={toggleLang} />
          ) : (
            <HomeScreen s={s} exporter={exporter} onOpen={pick} onAbout={() => setAbout(true)} onLang={toggleLang} />
          )}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  black: { backgroundColor: colors.black },
  // Keeps the phone layout on a wide browser window.
  column: { flex: 1, width: '100%', alignSelf: 'center', ...(Platform.OS === 'web' ? { maxWidth: 640 } : null) },
  wide: { maxWidth: '100%' },
});
