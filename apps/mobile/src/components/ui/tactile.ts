import type { ViewStyle } from 'react-native';

import { edgeShadow } from '@/theme/spacing';

/** A surface sinks onto its bottom edge when pressed; neighbours do not move. */
export function tactileStyle({
  pressed,
  edgeColor,
  depth,
  reducedMotion,
}: {
  pressed: boolean;
  edgeColor: string;
  depth: number;
  reducedMotion: boolean;
}): ViewStyle {
  if (pressed && !reducedMotion) {
    return { boxShadow: edgeShadow(edgeColor, 1), transform: [{ translateY: depth - 1 }] };
  }
  return { boxShadow: edgeShadow(edgeColor, depth), ...(pressed ? { opacity: 0.85 } : {}) };
}
