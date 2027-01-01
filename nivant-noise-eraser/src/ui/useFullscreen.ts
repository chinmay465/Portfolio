import { useCallback, useEffect, useState } from 'react';
import { NivantAudio } from '../../modules/nivant-audio';

const set = (on: boolean) => void NivantAudio.setFullscreen(on).catch((e) => console.warn('Full screen:', e));

/** The full-screen button. Leaving the player always turns it off. */
export function useFullscreen(inPlayer: boolean) {
  const [pressed, setPressed] = useState(false);
  if (pressed && !inPlayer) setPressed(false);

  useEffect(() => {
    if (!inPlayer) return;
    return () => set(false);
  }, [inPlayer]);

  const change = useCallback((on: boolean) => {
    setPressed(on);
    set(on);
  }, []);

  return { pressed, change };
}
