import { Linking } from 'react-native';

/**
 * Opens a web page in the phone's browser. With no network the browser shows its own offline
 * page; if no browser can open it, nothing happens instead of an unhandled error.
 */
export function openLink(url: string): void {
  Linking.openURL(url).catch(() => undefined);
}
