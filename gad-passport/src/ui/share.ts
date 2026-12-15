import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import { Platform, Share, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** Opens the share sheet with a message (WhatsApp and the rest). On web without a share sheet, copies it. */
export async function shareText(message: string, url: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (Platform.OS === 'web') {
      const nav = globalThis.navigator as Navigator | undefined;
      if (nav?.share) {
        await nav.share({ text: message });
        return 'shared';
      }
      await Clipboard.setStringAsync(message);
      return 'copied';
    }
    await Share.share({ message, url });
    return 'shared';
  } catch {
    return 'failed';
  }
}

/** Shares a picture of a view (the passport card). On web it downloads the PNG when the browser can't share files. */
export async function shareImage(ref: RefObject<ComponentRef<typeof View> | null>, text: string): Promise<'shared' | 'saved' | 'failed'> {
  try {
    if (Platform.OS === 'web') {
      const dataUri = await captureRef(ref, { format: 'png', result: 'data-uri' });
      const blob = await (await fetch(dataUri)).blob();
      const file = new File([blob], 'gad-passport.png', { type: 'image/png' });
      const nav = globalThis.navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav?.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], text });
        return 'shared';
      }
      const a = document.createElement('a');
      a.href = dataUri;
      a.download = 'gad-passport.png';
      a.click();
      return 'saved';
    }
    const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile' });
    await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: text, UTI: 'public.png' });
    return 'shared';
  } catch {
    return 'failed';
  }
}
