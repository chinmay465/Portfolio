import { useEffect, useRef, useState } from 'react';
import type { Fix } from '../core/types';
import { locate, type GpsProgress } from '../data/location';
import type { Strings } from './i18n';

/** Runs a GPS check with live progress, a Stop button and readable errors. */
export function useLocate(s: Strings) {
  const [progress, setProgress] = useState<GpsProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  // Stop listening to GPS if the screen closes mid-check.
  useEffect(() => () => abort.current?.abort(), []);

  async function run(): Promise<Fix | null> {
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setError(null);
    setProgress({ accuracy: null, seconds: 0 });
    const r = await locate(setProgress, ctrl.signal);
    if (abort.current === ctrl) abort.current = null;
    setProgress(null);
    if (r.ok) return r.fix;
    if (r.error !== 'cancelled') {
      setError(r.error === 'permission' ? s.permissionDenied : r.error === 'off' ? s.locationOff : s.locationError);
    }
    return null;
  }

  return { busy: progress != null, progress, error, run, stop: () => abort.current?.abort() };
}
