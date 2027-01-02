import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

// Web only: lets the website be installed to the home screen, where it opens like an app and
// works with no network (the service worker in dist/sw.js keeps every file). index.html
// catches Chrome's install offer early and keeps it in window.__gadInstall (see scripts/pwa.mjs).

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
  interface Window {
    __gadInstall?: InstallEvent | null;
  }
}

const isWeb = Platform.OS === 'web' && typeof window !== 'undefined';

export function isInstalled(): boolean {
  if (!isWeb) return true;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

export function isIos(): boolean {
  if (!isWeb) return false;
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

/** Whether to show the install card, and the browser's install offer when it has one. */
export function useInstall() {
  const [offer, setOffer] = useState<InstallEvent | null>(isWeb ? (window.__gadInstall ?? null) : null);
  const [installed, setInstalled] = useState(isInstalled());

  useEffect(() => {
    if (!isWeb) return;
    const onOffer = (e: Event) => {
      e.preventDefault();
      window.__gadInstall = e as InstallEvent;
      setOffer(e as InstallEvent);
    };
    const onInstalled = () => {
      window.__gadInstall = null;
      setOffer(null);
      setInstalled(true);
    };
    window.addEventListener('beforeinstallprompt', onOffer);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onOffer);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  async function install() {
    if (!offer) return;
    await offer.prompt();
    const { outcome } = await offer.userChoice;
    window.__gadInstall = null;
    setOffer(null);
    if (outcome === 'accepted') setInstalled(true);
  }

  return { show: isWeb && !installed, canPrompt: !!offer, ios: isIos(), install };
}
