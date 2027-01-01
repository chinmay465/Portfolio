import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { CleanSettings } from '../../modules/nivant-audio';
import { formatBytes, formatDuration } from '../core/format';
import { saveBlocker, spaceNeeded } from '../core/rules';
import { Button } from './Button';
import { Controls } from './Controls';
import { ExportPanel } from './ExportPanel';
import { Header } from './Header';
import type { Strings } from './i18n';
import { colors } from './theme';
import type { Exporter } from './useExport';
import type { Media } from './useMedia';
import { VideoPlayer, type VideoPlayerHandle } from './VideoPlayer';

interface Props {
  s: Strings;
  media: Media;
  /** The video alone: landscape on a phone, or the full-screen button. */
  full: boolean;
  fullPressed: boolean;
  onFullscreen: () => void;
  settings: CleanSettings;
  onChange: (patch: Partial<CleanSettings>) => void;
  exporter: Exporter;
  onBack: () => void;
  onOpen: () => void;
  onLang: () => void;
}

export function PlayerScreen({ s, media, full, fullPressed, onFullscreen, settings, onChange, exporter, onBack, onOpen, onLang }: Props) {
  const [dragging, setDragging] = useState(false);
  const player = useRef<VideoPlayerHandle>(null);
  const header = (
    <Header title={s.appName} back={{ label: s.back, onPress: onBack }} actions={[{ label: s.langToggle, onPress: onLang }]} />
  );

  if (media.status !== 'ready') {
    return (
      <View style={styles.root}>
        {header}
        <View style={styles.wrap}>
          {media.status === 'loading' ? (
            <Text style={styles.meta}>{s.checking}</Text>
          ) : (
            <>
              <Text style={styles.problem}>{s.cantRead}</Text>
              <Button label={s.openAnother} onPress={onOpen} />
            </>
          )}
        </View>
      </View>
    );
  }

  const { uri, info } = media;
  const blocker = saveBlocker(info, settings);
  const meta = [
    info.durationMs != null ? formatDuration(info.durationMs) : '',
    info.sizeBytes != null ? formatBytes(info.sizeBytes) : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const save = () => {
    // Saving is faster with the player idle.
    player.current?.pause();
    exporter.start(uri, info.name, settings, player.current?.audioTrack() ?? 0);
  };

  // Rotation must only restyle: moving the player in the tree would restart playback.
  return (
    <View style={styles.root}>
      {!full && header}
      <VideoPlayer
        key={uri}
        ref={player}
        s={s}
        source={uri}
        settings={settings}
        style={full ? styles.fullVideo : styles.video}
        full={full}
        pressed={fullPressed}
        onFullscreen={onFullscreen}
      />
      {!full && (
        <ScrollView contentContainerStyle={styles.wrap} scrollEnabled={!dragging}>
          <View>
            <Text style={styles.file} numberOfLines={2}>
              {info.name}
            </Text>
            {!!meta && <Text style={styles.meta}>{meta}</Text>}
          </View>
          <Controls s={s} settings={settings} onChange={onChange} onDragging={setDragging} />
          <ExportPanel s={s} exporter={exporter} />
          {exporter.state.status !== 'running' && (
            <View style={styles.save}>
              <Button label={s.save} disabled={!!blocker} onPress={save} />
              {blocker && (
                <Text style={styles.reason}>
                  {s.blockers[blocker]}
                  {blocker === 'no-space' &&
                    ` ${s.spaceNeeded(formatBytes(spaceNeeded(info.sizeBytes ?? 0)), formatBytes(info.freeBytes))}`}
                </Text>
              )}
            </View>
          )}
          <Button label={s.openAnother} onPress={onOpen} kind="plain" />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  video: { width: '100%', aspectRatio: 16 / 9, backgroundColor: colors.black },
  fullVideo: { flex: 1, width: '100%', backgroundColor: colors.black },
  wrap: { padding: 16, gap: 14, paddingBottom: 32 },
  file: { fontSize: 17, fontWeight: '800', color: colors.ink },
  meta: { fontSize: 14, color: colors.muted },
  problem: { fontSize: 15, lineHeight: 22, color: colors.danger },
  save: { gap: 8 },
  reason: { fontSize: 14, lineHeight: 20, color: colors.warn, textAlign: 'center' },
});
