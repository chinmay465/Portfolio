import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, PermissionsAndroid, Platform } from 'react-native';
import { NivantAudio, type CleanSettings, type ExportState } from '../../modules/nivant-audio';

async function askToNotify() {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 33) return;
  try {
    await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
  } catch {
    // Saving works without the notification.
  }
}

export function useExport() {
  const [state, setState] = useState<ExportState>(() => NivantAudio.getExportState());
  const starting = useRef(false);

  useEffect(() => {
    const read = () => setState(NivantAudio.getExportState());
    const sub = NivantAudio.addListener('onExport', setState);
    // Catches anything that changed before the listener was on, or while in the background.
    read();
    const app = AppState.addEventListener('change', (s) => {
      if (s === 'active') read();
    });
    return () => {
      sub.remove();
      app.remove();
    };
  }, []);

  const start = useCallback(async (uri: string, name: string, settings: CleanSettings, audioTrack: number) => {
    if (starting.current) return;
    starting.current = true;
    try {
      await askToNotify();
      await NivantAudio.startExport(uri, name, settings, audioTrack);
    } catch (e) {
      setState({ status: 'failed', name, code: 'failed', detail: String(e) });
    } finally {
      starting.current = false;
    }
  }, []);

  const cancel = useCallback(() => {
    NivantAudio.cancelExport().catch(() => {});
  }, []);

  const dismiss = useCallback(() => {
    NivantAudio.clearExport();
    setState(NivantAudio.getExportState());
  }, []);

  return { state, start, cancel, dismiss };
}

export type Exporter = ReturnType<typeof useExport>;
