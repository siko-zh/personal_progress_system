import type { ViewStyle } from 'react-native';

import type { Theme } from '@/theme';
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

/** The volumetric card: elevated surface, 2 px frame and a darker bottom edge. */
export function cardSurface(theme: Theme): ViewStyle {
  return {
    backgroundColor: theme.colors.backgroundElevated,
    borderColor: theme.colors.separator,
    borderWidth: 2,
    borderRadius: theme.radius.lg,
    boxShadow: edgeShadow(theme.colors.separator, theme.edge.card),
  };
}

/** A neutral raised key (secondary button, stepper +/-, tappable row) that sinks when pressed. */
export function keySurface(theme: Theme, pressed: boolean, reducedMotion: boolean): ViewStyle {
  return {
    backgroundColor: theme.colors.backgroundElevated,
    borderColor: theme.colors.separator,
    borderWidth: 2,
    ...tactileStyle({ pressed, edgeColor: theme.colors.separator, depth: theme.edge.card, reducedMotion }),
  };
}
