import { Ionicons } from '@expo/vector-icons';
import { forwardRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { keySurface } from '@/components/ui/tactile';
import { useTheme } from '@/hooks/use-theme';
import { withAppFont } from '@/theme/typography';
import { hapticSelection } from '@/lib/haptics';
import { systemMessage, t, useTranslation } from '@/lib/i18n';

export type StepperFieldProps = {
  label: string;
  value: string;
  onChangeText: (next: string) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  /** Optional 1-tap quick-select values (e.g. [1,2,3,4,5,6,7] for days/week). */
  presets?: readonly number[];
  /** Compact layout for side-by-side 2-column rows (e.g. Pomodoro config). */
  compact?: boolean;
  placeholder?: string;
  hint?: string;
  error?: string;
  editable?: boolean;
  testID?: string;
};

function parseWhole(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

/**
 * Compact tactile numeric stepper for counts, Pomodoro intervals, and weekly/monthly
 * frequencies. Keeps an editable center readout so typing exact values stays effortless.
 */
export const StepperField = forwardRef<TextInput, StepperFieldProps>(function StepperField(
  {
    label,
    value,
    onChangeText,
    min = 1,
    max = 999,
    step = 1,
    unit,
    presets,
    compact = false,
    placeholder,
    hint,
    error,
    editable = true,
    testID,
  },
  ref,
) {
  'use no memo'; // Copy follows the current language.
  useTranslation();
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const [focused, setFocused] = useState(false);

  const numeric = parseWhole(value);
  const canDecrement = editable && numeric !== null && numeric > min;
  const canIncrement = editable && (numeric === null || numeric < max);

  const commit = (next: number) => {
    void hapticSelection();
    onChangeText(String(Math.min(max, Math.max(min, next))));
  };

  const btnSize = compact ? 34 : 38;

  return (
    <View style={styles.field}>
      <ThemedText variant="small" color="textSecondary" numberOfLines={1}>
        {label}
      </ThemedText>

      <View
        style={[
          styles.surface,
          compact && styles.surfaceCompact,
          {
            backgroundColor: theme.colors.backgroundElevated,
            borderColor: error
              ? theme.colors.statusError
              : focused
                ? theme.colors.accentPrimary
                : theme.colors.separator,
            borderRadius: theme.radius.md,
          },
        ]}>
        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Decrease')}
            disabled={!canDecrement}
            hitSlop={compact ? 6 : 2}
            onPress={() => commit((numeric ?? min) - step)}
            testID={testID ? `${testID}-minus` : undefined}
            style={({ pressed }) => [
              styles.btn,
              {
                width: btnSize,
                height: btnSize,
                borderRadius: theme.radius.sm,
              },
              keySurface(theme, pressed && canDecrement, reducedMotion),
              !canDecrement && { opacity: 0.36 },
            ]}>
            <Ionicons name="remove" size={compact ? 16 : 18} color={theme.colors.textPrimary} />
          </Pressable>

          <View style={styles.center}>
            <TextInput
              ref={ref}
              value={value}
              onChangeText={onChangeText}
              placeholder={placeholder ?? '—'}
              placeholderTextColor={theme.colors.textTertiary}
              keyboardType="number-pad"
              selectTextOnFocus
              editable={editable}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              accessibilityLabel={label}
              testID={testID}
              style={withAppFont([
                styles.input,
                compact && styles.inputCompact,
                { color: theme.colors.textPrimary },
              ])}
            />
            {unit ? (
              <ThemedText variant="caption" color="textTertiary" style={styles.unit}>
                {unit}
              </ThemedText>
            ) : null}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Increase')}
            disabled={!canIncrement}
            hitSlop={compact ? 6 : 2}
            onPress={() => commit(numeric === null ? min : numeric + step)}
            testID={testID ? `${testID}-plus` : undefined}
            style={({ pressed }) => [
              styles.btn,
              {
                width: btnSize,
                height: btnSize,
                borderRadius: theme.radius.sm,
              },
              keySurface(theme, pressed && canIncrement, reducedMotion),
              !canIncrement && { opacity: 0.36 },
            ]}>
            <Ionicons name="add" size={compact ? 16 : 18} color={theme.colors.textPrimary} />
          </Pressable>
        </View>

        {presets && presets.length > 0 ? (
          <View style={styles.presets}>
            {presets.map((preset) => {
              const active = numeric === preset;
              return (
                <Pressable
                  key={preset}
                  disabled={!editable}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => commit(preset)}
                  testID={testID ? `${testID}-preset-${preset}` : undefined}
                  style={({ pressed }) => [
                    styles.chip,
                    {
                      backgroundColor: active
                        ? theme.colors.accentSoft
                        : theme.colors.backgroundSecondary,
                      borderColor: active ? theme.colors.accentPrimary : 'transparent',
                      borderRadius: theme.radius.sm,
                      opacity: !editable ? 0.45 : pressed ? 0.78 : 1,
                    },
                  ]}>
                  <ThemedText
                    variant="caption"
                    style={[
                      styles.chipText,
                      { color: active ? theme.colors.accentPrimary : theme.colors.textSecondary },
                    ]}>
                    {preset}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>

      {error ? (
        <ThemedText variant="small" color="statusError" accessibilityRole="alert">
          {systemMessage(error)}
        </ThemedText>
      ) : hint ? (
        <ThemedText variant="caption" color="textTertiary">
          {hint}
        </ThemedText>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  field: { gap: 6 },
  surface: {
    borderWidth: 2,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 10,
  },
  surfaceCompact: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  btn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 3,
    minWidth: 0,
  },
  input: {
    minWidth: 32,
    maxWidth: 68,
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    paddingVertical: 2,
    paddingHorizontal: 2,
  },
  inputCompact: {
    fontSize: 16,
    minWidth: 28,
    maxWidth: 48,
  },
  unit: { fontWeight: '600' },
  presets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    flexGrow: 1,
    minWidth: 32,
    minHeight: 30,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
