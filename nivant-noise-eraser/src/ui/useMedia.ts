import * as DocumentPicker from 'expo-document-picker';
import * as Linking from 'expo-linking';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { NivantAudio, type MediaInfo } from '../../modules/nivant-audio';
import { isOpenable } from '../core/rules';

export type Media =
  | { status: 'loading'; uri: string }
  | { status: 'ready'; uri: string; info: MediaInfo }
  | { status: 'unreadable'; uri: string };

export function useMedia() {
  const [media, setMedia] = useState<Media | null>(null);
  const latest = useRef(0);

  const open = useCallback(async (uri: string) => {
    const id = ++latest.current;
    setMedia({ status: 'loading', uri });
    try {
      const info = await NivantAudio.inspect(uri);
      if (id === latest.current) setMedia({ status: 'ready', uri, info });
    } catch {
      if (id === latest.current) setMedia({ status: 'unreadable', uri });
    }
  }, []);

  const pick = useCallback(async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['video/*', 'audio/*'],
        copyToCacheDirectory: false,
        multiple: false,
      });
      if (!res.canceled && res.assets[0]) await open(res.assets[0].uri);
    } catch {
      // The picker is already open, or the phone has none: stay where we are.
    }
  }, [open]);

  const close = useCallback(() => {
    latest.current++;
    setMedia(null);
  }, []);

  // "Open with" in My Files or Gallery.
  useEffect(() => {
    const read = (url: string | null) => {
      if (isOpenable(url, Platform.OS === 'web')) open(url);
    };
    Linking.getInitialURL()
      .then(read)
      .catch(() => {});
    const sub = Linking.addEventListener('url', (e) => read(e.url));
    return () => sub.remove();
  }, [open]);

  return { media, pick, close };
}
