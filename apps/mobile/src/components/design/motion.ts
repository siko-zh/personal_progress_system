import { useEffect } from 'react';
import {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { motion } from '@/theme/motion';

export const railTimingConfig = {
  duration: motion.base,
  easing: Easing.bezier(0.23, 1, 0.32, 1),
  reduceMotion: ReduceMotion.System,
} as const;

/** UI-thread progress fill that follows the operating-system Reduced Motion setting. */
export function useAnimatedRailStyle(target: number) {
  const clamped = Math.min(1, Math.max(0, target));
  const progress = useSharedValue(clamped);

  useEffect(() => {
    progress.set(withTiming(clamped, railTimingConfig));
  }, [clamped, progress]);

  return useAnimatedStyle(() => ({
    width: `${progress.get() * 100}%` as `${number}%`,
  }));
}
