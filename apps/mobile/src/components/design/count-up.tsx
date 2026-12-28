import { useEffect, useRef, useState } from 'react';

import { ThemedText, type ThemedTextProps } from '@/components/themed-text';
import { useMotionReduced } from './motion-preference';

const DURATION_MS = 700;

export type CountUpProps = Omit<ThemedTextProps, 'children'> & {
  value: number;
  /** Where the count starts on mount. */
  from?: number;
  /** Receives an integer. */
  format: (n: number) => string;
};

/** A number that counts from the previous value (from `from` on mount); spoken as the final one. */
export function CountUp({ value, from: start = 0, format, ...rest }: CountUpProps) {
  const reduced = useMotionReduced();
  const target = Math.round(value);
  const [shown, setShown] = useState(reduced ? target : Math.round(start));
  const current = useRef(shown);

  useEffect(() => {
    const from = current.current;
    if (reduced || from === target) {
      current.current = target;
      return;
    }
    const start = Date.now();
    let frame = 0;
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / DURATION_MS);
      current.current = Math.round(from + (target - from) * (1 - (1 - p) ** 3));
      setShown(current.current);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, reduced]);

  return (
    <ThemedText accessibilityLabel={format(target)} {...rest}>
      {format(reduced ? target : shown)}
    </ThemedText>
  );
}
