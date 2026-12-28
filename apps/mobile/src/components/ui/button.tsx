import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { keySurface, tactileStyle } from '@/components/ui/tactile';
import { useTheme } from '@/hooks/use-theme';

/** `primary` is the screen's one main action (at most one large one per screen); `danger` confirms a destructive action, `dangerGhost` only offers one. */
export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'quiet'
  | 'ghost'
  | 'danger'
  | 'dangerGhost';
export type ButtonSize = 'lg' | 'md' | 'sm';

export type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  /** Set on a button that reveals or hides content. */
  expanded?: boolean;
  icon?: ReactNode;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

const LABEL_VARIANT = { lg: 'label', md: 'body', sm: 'small' } as const;

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'lg',
  disabled = false,
  loading = false,
  expanded,
  icon,
  fullWidth = false,
  style,
  testID,
}: ButtonProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const inactive = disabled || loading;
  const minHeight = { lg: theme.size.controlLg, md: theme.size.controlMd, sm: theme.size.controlSm }[size];
  const bordered = variant === 'secondary' || variant === 'quiet';
  const labelColor =
    variant === 'primary'
      ? 'accentCtaText'
      : variant === 'danger'
        ? 'accentContrast'
        : variant === 'quiet'
          ? 'accentPrimary'
          : variant === 'secondary'
            ? 'textPrimary'
            : variant === 'dangerGhost'
              ? 'statusError'
              : 'textSecondary';

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: inactive, busy: loading, ...(expanded !== undefined ? { expanded } : {}) }}
      disabled={inactive}
      onPress={onPress}
      hitSlop={size === 'sm' ? 6 : size === 'md' ? 2 : undefined}
      style={({ pressed }) => {
        const down = pressed && !inactive;
        const filled =
          variant === 'primary'
            ? { fill: theme.colors.accentCta, edgeColor: theme.colors.accentCtaEdge }
            : variant === 'danger'
              ? { fill: theme.colors.statusError, edgeColor: theme.colors.statusErrorEdge }
              : null;
        return [
        styles.button,
        filled
          ? {
              backgroundColor: filled.fill,
              ...tactileStyle({ pressed: down, edgeColor: filled.edgeColor, depth: theme.edge.control, reducedMotion }),
            }
          : bordered
            ? keySurface(theme, down, reducedMotion)
            : { backgroundColor: 'transparent', borderWidth: 0, ...(down ? { opacity: 0.85 } : {}) },
        {
          borderRadius: size === 'lg' ? theme.radius.md : theme.radius.sm,
          paddingVertical: theme.spacing.xs,
          paddingHorizontal: size === 'sm' ? theme.spacing.sm2 : theme.spacing.md,
          minHeight,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        inactive && { opacity: 0.5 },
        style,
        ];
      }}>
      {loading ? (
        <ActivityIndicator color={theme.colors[labelColor]} size="small" />
      ) : (
        <View style={styles.content}>
          {icon}
          <ThemedText variant={LABEL_VARIANT[size]} color={labelColor} style={styles.label}>
            {title}
          </ThemedText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  content: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  label: {
    flexShrink: 1,
    textAlign: 'center',
    fontWeight: '600',
  },
});
