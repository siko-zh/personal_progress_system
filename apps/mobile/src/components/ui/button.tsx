import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

/** `danger` confirms a destructive action; `dangerGhost` only offers one. */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerGhost';
export type ButtonSize = 'sm' | 'md';

export type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  icon,
  fullWidth = false,
  style,
  testID,
}: ButtonProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const inactive = disabled || loading;
  const compact = size === 'sm';

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor:
            variant === 'primary'
              ? theme.colors.accentPrimary
              : variant === 'danger'
                ? theme.colors.statusError
                : variant === 'secondary'
                  ? theme.colors.backgroundSecondary
                  : 'transparent',
          borderColor:
            variant === 'secondary' ? theme.colors.separator : 'transparent',
          borderWidth: variant === 'secondary' ? StyleSheet.hairlineWidth : 0,
          borderRadius: theme.radius.md,
          paddingVertical: compact ? theme.spacing.xs : theme.spacing.sm,
          paddingHorizontal: compact ? theme.spacing.sm : theme.spacing.md,
          minHeight: 48,
          opacity: inactive ? 0.5 : pressed ? 0.85 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
          transform: [{ scale: pressed && !inactive && !reducedMotion ? 0.985 : 1 }],
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator
          color={
            variant === 'primary' || variant === 'danger'
              ? theme.colors.accentContrast
              : variant === 'dangerGhost'
                ? theme.colors.statusError
                : theme.colors.accentPrimary
          }
          size="small"
        />
      ) : (
        <View style={styles.content}>
          {icon}
          <ThemedText
            variant={compact ? 'small' : 'headline'}
            color={
              variant === 'primary' || variant === 'danger'
                ? 'accentContrast'
                : variant === 'secondary'
                  ? 'textPrimary'
                  : variant === 'dangerGhost'
                    ? 'statusError'
                    : 'accentPrimary'
            }
            style={[styles.label, compact && styles.labelCompact]}>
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
    overflow: 'hidden',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  label: {
    textAlign: 'center',
    fontWeight: '600',
  },
  labelCompact: {
    fontWeight: '600',
  },
});
