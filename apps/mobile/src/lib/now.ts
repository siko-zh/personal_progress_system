import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * The current time: the clock a screen's data was read at (`anchorIso`, read at
 * the device time `readAtMs`) moved on with the device clock. Ticks every
 * minute and resyncs when the app returns to the foreground.
 */
export function useNowMs(anchorIso: string | undefined, readAtMs: number, intervalMs = 60_000): number {
  const [deviceMs, setDeviceMs] = useState(() => Date.now());

  useEffect(() => {
    const sync = () => setDeviceMs(Date.now());
    // First tick on the next full interval (minute) boundary, then every interval.
    let tick: ReturnType<typeof setInterval> | undefined;
    const first = setTimeout(() => {
      sync();
      tick = setInterval(sync, intervalMs);
    }, intervalMs - (Date.now() % intervalMs));
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync();
    });
    return () => {
      clearTimeout(first);
      clearInterval(tick);
      sub.remove();
    };
  }, [intervalMs]);

  return (anchorIso ? Date.parse(anchorIso) : 0) + Math.max(0, deviceMs - readAtMs);
}
