import { useEffect, useRef } from 'react';
import {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { motion } from '@/theme/motion';
import { useMotionReduced } from './motion-preference';

export const railTimingConfig = {
  duration: motion.base,
  easing: Easing.bezier(0.23, 1, 0.32, 1),
  reduceMotion: ReduceMotion.System,
} as const;

/** UI-thread progress fill that follows the operating-system Reduced Motion setting. */
export function useAnimatedRailStyle(target: number) {
  const clamped = Math.min(1, Math.max(0, target));
  // The first show grows from zero; with reduced motion it starts at the value.
  const progress = useSharedValue(useMotionReduced() ? clamped : 0);

  useEffect(() => {
    progress.set(withTiming(clamped, railTimingConfig));
  }, [clamped, progress]);

  return useAnimatedStyle(() => ({
    width: `${progress.get() * 100}%` as `${number}%`,
  }));
}

const growSpring = { duration: 220, dampingRatio: 0.65 } as const;
const popSpring = { duration: 300, dampingRatio: 0.45 } as const;

/** Scales 0→1 along one axis from its start, once on mount, with a slight overshoot. */
export function useGrowStyle(axis: 'x' | 'y', delayMs = 0) {
  const reduced = useMotionReduced();
  const scale = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    scale.set(reduced ? 1 : withDelay(delayMs, withSpring(1, growSpring)));
  }, [reduced, delayMs, scale]);

  return useAnimatedStyle(() => ({
    transform: [axis === 'x' ? { scaleX: scale.get() } : { scaleY: scale.get() }],
    transformOrigin: axis === 'x' ? 'left' : 'bottom',
  }));
}

/** Springs 0.6→1 when `active` turns true after the first render; otherwise at rest. */
export function usePopStyle(active: boolean) {
  const reduced = useMotionReduced();
  const scale = useSharedValue(1);
  const wasActive = useRef(active);

  useEffect(() => {
    const turnedOn = active && !wasActive.current;
    wasActive.current = active;
    if (turnedOn && !reduced) {
      scale.set(withSequence(withTiming(0.6, { duration: 0 }), withSpring(1, popSpring)));
    }
  }, [active, reduced, scale]);

  return useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
}
