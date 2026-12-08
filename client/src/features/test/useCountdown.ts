import { useEffect, useRef, useState } from 'react';

/**
 * Milliseconds left until `expiresAt` according to the SERVER's clock.
 *
 * The remaining time is recomputed from absolute timestamps on every tick
 * instead of decrementing a counter, so it can't drift, and it's correct
 * immediately after a refresh, a sleeping phone or a throttled background tab.
 * `onExpire` fires exactly once when time runs out.
 */
export function useCountdown(expiresAt: string, clockOffsetMs: number, onExpire?: () => void) {
  const deadline = Date.parse(expiresAt);
  const [remainingMs, setRemainingMs] = useState(() =>
    Math.max(0, deadline - (Date.now() + clockOffsetMs)),
  );

  const onExpireRef = useRef(onExpire);
  useEffect(() => {
    onExpireRef.current = onExpire;
  });

  useEffect(() => {
    let fired = false;
    const tick = () => {
      const left = Math.max(0, deadline - (Date.now() + clockOffsetMs));
      setRemainingMs(left);
      if (left === 0 && !fired) {
        fired = true;
        onExpireRef.current?.();
      }
    };
    const timer = setInterval(tick, 250);
    // Recompute immediately when the tab becomes visible again.
    document.addEventListener('visibilitychange', tick);
    // Already expired when mounted (e.g. reopened after the deadline).
    const initial = setTimeout(tick, 0);
    return () => {
      clearInterval(timer);
      clearTimeout(initial);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [deadline, clockOffsetMs]);

  return remainingMs;
}
