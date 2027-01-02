import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Fort, Lang } from '../core/types';
import { toBlocks, type FortInfo } from '../data/fortInfo';
import type { Strings } from './i18n';
import { openLink } from './openLink';
import type { Pano } from './panoHtml';
import { colors, radius } from './theme';

const PREVIEW_CHARS = 550;

/** The fort's history from Wikipedia, in the app's language when there is an article in it. Works offline. */
export function HistoryCard({ s, lang, info }: { s: Strings; lang: Lang; info: FortInfo | undefined }) {
  const [open, setOpen] = useState(false);
  if (!info) {
    return (
      <View style={styles.card}>
        <ActivityIndicator color={colors.saffron} />
      </View>
    );
  }
  const otherLang: Lang = lang === 'mr' ? 'en' : 'mr';
  const article = info[lang] ?? info[otherLang];
  return (
    <View style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">
        {s.history}
      </Text>
      {!article ? (
        <Text style={styles.muted}>{s.historyNone}</Text>
      ) : (
        <>
          {!info[lang] && <Text style={styles.muted}>{s.historyOtherLang}</Text>}
          <Body text={article.text} open={open} />
          <Pressable onPress={() => setOpen(!open)} accessibilityRole="button">
            <Text style={styles.link}>{open ? s.showLess : s.readMore}</Text>
          </Pressable>
          <Pressable onPress={() => openLink(article.url)} accessibilityRole="link">
            <Text style={styles.credit}>{s.wikiCredit(article.title)}</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

function Body({ text, open }: { text: string; open: boolean }) {
  const blocks = toBlocks(text);
  let used = 0;
  const shown: { heading?: string; paras: string[] }[] = [];
  for (const b of blocks) {
    if (!open && used >= PREVIEW_CHARS) break;
    const paras: string[] = [];
    for (const p of b.paras) {
      if (!open && used >= PREVIEW_CHARS) break;
      paras.push(p);
      used += p.length;
    }
    shown.push({ heading: b.heading, paras });
  }
  return (
    <View style={{ gap: 8 }}>
      {shown.map((b, i) => (
        <View key={i} style={{ gap: 6 }}>
          {b.heading && (open || i > 0) && <Text style={styles.heading}>{b.heading}</Text>}
          {b.paras.map((p, j) => (
            <Text key={j} style={styles.para}>
              {p}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

/** 360° photos of the fort from Wikimedia Commons, and Google Street View for every fort. Needs network. */
export function PanoCard({
  s,
  fort,
  info,
  onPano,
}: {
  s: Strings;
  fort: Fort;
  info: FortInfo | undefined;
  onPano: (p: Pano) => void;
}) {
  const panos = info?.panos ?? [];
  const streetView = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${fort.lat},${fort.lng}`;
  return (
    <View style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">
        {s.views360}
      </Text>
      {info && panos.length === 0 && <Text style={styles.muted}>{s.panoNone}</Text>}
      {panos.map((p, i) => (
        <Pressable key={p.file} onPress={() => onPano(p)} style={styles.panoRow} accessibilityRole="button">
          <Text style={styles.panoIcon}>🔄</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.panoName}>{s.panoView(i + 1)}</Text>
            <Text style={styles.muted} numberOfLines={1}>
              {p.artist || 'Wikimedia Commons'} · {p.license}
            </Text>
          </View>
        </Pressable>
      ))}
      <Pressable onPress={() => openLink(streetView)} style={styles.secondary} accessibilityRole="link">
        <Text style={styles.secondaryText}>{s.streetView}</Text>
      </Pressable>
      <Text style={styles.muted}>{s.panoNeedsNet}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, borderWidth: 1, borderColor: colors.line, gap: 10 },
  title: { fontSize: 18, fontWeight: '800', color: colors.ink },
  heading: { fontSize: 16, fontWeight: '800', color: colors.ink, marginTop: 4 },
  para: { fontSize: 15, lineHeight: 23, color: colors.ink },
  muted: { fontSize: 13, color: colors.muted },
  credit: { fontSize: 12, color: colors.muted, textDecorationLine: 'underline' },
  link: { color: colors.saffron, fontWeight: '700', fontSize: 15 },
  panoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.saffronSoft,
  },
  panoIcon: { fontSize: 24 },
  panoName: { fontSize: 15, fontWeight: '700', color: colors.ink },
  secondary: {
    borderWidth: 1,
    borderColor: colors.saffron,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
  },
  secondaryText: { color: colors.saffron, fontWeight: '700', fontSize: 15 },
});
