import { Image, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { ExportPanel } from './ExportPanel';
import { Header } from './Header';
import type { Strings } from './i18n';
import { colors } from './theme';
import type { Exporter } from './useExport';

interface Props {
  s: Strings;
  exporter: Exporter;
  onOpen: () => void;
  onAbout: () => void;
  onLang: () => void;
}

export function HomeScreen({ s, exporter, onOpen, onAbout, onLang }: Props) {
  return (
    <View style={styles.root}>
      <Header
        actions={[
          { label: s.about, onPress: onAbout },
          { label: s.langToggle, onPress: onLang },
        ]}
      />
      <ScrollView contentContainerStyle={styles.wrap}>
        <View style={styles.hero}>
          <Image source={require('../../assets/android-icon-foreground.png')} style={styles.mark} alt="" />
          <Text style={styles.name} accessibilityRole="header">
            {s.appName}
          </Text>
          <Text style={styles.tagline}>{s.tagline}</Text>
        </View>
        <ExportPanel s={s} exporter={exporter} />
        <View style={styles.open}>
          <Button label={s.openVideo} onPress={onOpen} big />
          <Text style={styles.hint}>{s.anyLength}</Text>
          <Text style={styles.hint}>{s.openHint}</Text>
        </View>
        <View style={styles.foot}>
          <Text style={styles.small}>{s.offline}</Text>
          {Platform.OS === 'web' && <Text style={styles.preview}>{s.preview}</Text>}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  wrap: { flexGrow: 1, padding: 20, gap: 24, justifyContent: 'space-between' },
  hero: { alignItems: 'center', marginTop: 12 },
  mark: { width: 200, height: 200, marginVertical: -36 },
  name: { fontSize: 44, lineHeight: 60, fontWeight: '800', color: colors.ink },
  tagline: { fontSize: 16, lineHeight: 24, color: colors.muted, textAlign: 'center' },
  open: { gap: 10, alignItems: 'stretch' },
  hint: { fontSize: 14, lineHeight: 21, color: colors.muted, textAlign: 'center' },
  foot: { gap: 6 },
  small: { fontSize: 14, lineHeight: 20, color: colors.ink, textAlign: 'center' },
  preview: { fontSize: 13, lineHeight: 19, color: colors.warn, textAlign: 'center' },
});
