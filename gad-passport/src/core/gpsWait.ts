// How long to wait for a GPS fix. On a fort there is often no mobile network, so the phone
// has no network help (A-GPS) and its first fix can take one to three minutes under open sky.
// The app keeps listening and shows the accuracy as it improves, instead of failing fast.

export const GPS_WAIT = {
  /** Stop as soon as a reading is this good (metres). */
  great: 20,
  /** After `settleMs`, a reading this good (the stamp limit) is enough. */
  enough: 50,
  settleMs: 15_000,
  /** Give up after this long and use the best reading so far, if any. */
  maxMs: 180_000,
} as const;

/** Whether to stop listening, given the best accuracy so far (null: no reading yet). */
export function gpsDone(bestAccuracy: number | null, elapsedMs: number): boolean {
  if (elapsedMs >= GPS_WAIT.maxMs) return true;
  if (bestAccuracy == null) return false;
  if (bestAccuracy <= GPS_WAIT.great) return true;
  return elapsedMs >= GPS_WAIT.settleMs && bestAccuracy <= GPS_WAIT.enough;
}
