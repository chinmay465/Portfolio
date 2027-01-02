import { WebView } from 'react-native-webview';

/** Shows the viewer page in a web view (Android, iOS). */
export function PanoFrame({ html, title }: { html: string; title: string }) {
  return (
    <WebView
      source={{ html, baseUrl: 'https://commons.wikimedia.org/' }}
      originWhitelist={['*']}
      style={{ flex: 1, backgroundColor: '#111' }}
      allowsFullscreenVideo={false}
      setSupportMultipleWindows={false}
      accessibilityLabel={title}
    />
  );
}
