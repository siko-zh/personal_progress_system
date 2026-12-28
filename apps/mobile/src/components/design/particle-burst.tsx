import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useMotionReduced } from './motion-preference';

const DURATION_MS = 600;

export type ParticleBurstProps = {
  /** Each increase above 0 plays the burst once. */
  playKey: number;
  colors: string[];
  count?: number;
  radius?: number;
  testID?: string;
};

function Particle({ index, count, radius, color }: { index: number; count: number; radius: number; color: string }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withTiming(1, { duration: DURATION_MS, easing: Easing.out(Easing.cubic) }));
  }, [progress]);

  const angle = (index / count) * Math.PI * 2 + (index % 2) * 0.3;
  const distance = radius * (0.7 + (index % 3) * 0.2);
  const x = Math.cos(angle) * distance;
  const y = Math.sin(angle) * distance;
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: p < 0.55 ? 1 : (1 - p) / 0.45,
      transform: [
        { translateX: x * p },
        // A little gravity so the burst falls instead of stopping.
        { translateY: y * p + radius * 0.5 * p * p },
        { rotate: `${p * angle}rad` },
        { scale: 0.4 + 0.6 * Math.min(1, p * 3) },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.particle,
        { backgroundColor: color, height: index % 2 ? 8 : 12, borderRadius: index % 2 ? 4 : 2 },
        style,
      ]}
    />
  );
}

/** A one-shot burst from the centre of the parent; never takes touches or speaks. */
export function ParticleBurst({ playKey, colors, count = 10, radius = 34, testID }: ParticleBurstProps) {
  const reduced = useMotionReduced();
  const [finished, setFinished] = useState(0);
  const active = !reduced && playKey > finished;

  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setFinished(playKey), DURATION_MS);
    return () => clearTimeout(timer);
  }, [active, playKey]);

  if (!active) return null;
  return (
    <View
      testID={testID}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={styles.layer}>
      {Array.from({ length: count }, (_, index) => (
        <Particle key={`${playKey}-${index}`} index={index} count={count} radius={radius} color={colors[index % colors.length]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  particle: { position: 'absolute', width: 8 },
});
