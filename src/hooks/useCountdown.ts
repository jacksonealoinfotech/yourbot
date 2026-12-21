import { useEffect, useState } from 'react';

/**
 * Whole seconds left until `untilMs` (epoch milliseconds), ticking once per second.
 * Returns 0 when there is no deadline or it has passed.
 */
export function useCountdown(untilMs: number | null): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (untilMs === null) {
      return undefined;
    }
    let timer: number | undefined;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (current < untilMs) {
        // Wake at the next whole-second boundary of the remaining time.
        const remainder = (untilMs - current) % 1000;
        timer = window.setTimeout(tick, remainder === 0 ? 1000 : remainder);
      }
    };
    timer = window.setTimeout(tick, 0);
    return () => {
      window.clearTimeout(timer);
    };
  }, [untilMs]);

  if (untilMs === null) {
    return 0;
  }
  return Math.max(0, Math.ceil((untilMs - now) / 1000));
}

/** `75` -> `1:15`. */
export function formatCountdown(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}
