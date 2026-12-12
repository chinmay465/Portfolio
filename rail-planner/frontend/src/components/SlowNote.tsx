import { useEffect, useState } from "react";

/** True once `busy` has stayed true for `afterMs`; resets as soon as it turns false. */
export function useSlow(busy: boolean, afterMs = 4000): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!busy) return;
    const t = setTimeout(() => setSlow(true), afterMs);
    return () => clearTimeout(t);
  }, [busy, afterMs]);
  return slow;
}

/**
 * Shown while a request is unusually slow. The hosted app sleeps when idle, so the first request
 * after a pause waits for the server to start (about 30 s); without this the page looks stuck.
 */
export function SlowNote({ busy }: { busy: boolean }) {
  const slow = useSlow(busy);
  if (!slow) return null;
  return (
    <p className="slow-note" role="status">
      Still working. If the server was idle it takes about 30 seconds to start, so the first request can be slow.
    </p>
  );
}
