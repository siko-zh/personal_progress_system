import { Pressable, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { tactileStyle } from '@/components/ui/tactile';
import { countOf, t, useTranslation } from '@/lib/i18n';

const NORM_OPTIONS = [1, 2, 3, 4, 5, 6, 7] as const;

export type WeeklyNormPickerProps = {
  /** Weekly norm (1..7 days) or null for «No streak» («Без стрика»). */
  value: number | null;
  onChange: (value: number | null) => void;
  disabled?: boolean;
  testID?: string;
};

/** «Days per week» picker (1–7 or «No streak») in track create/edit forms (PP2). */
export function WeeklyNormPicker({
  value,
  onChange,
  disabled = false,
  testID = 'weekly-norm-picker',
}: WeeklyNormPickerProps) {
  'use no memo'; // Copy follows the current language.
  useTranslation();
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const raised = (selected: boolean, pressed: boolean) =>
    selected
      ? tactileStyle({ pressed, edgeColor: theme.colors.accentPrimary, depth: theme.edge.card, reducedMotion })
      : null;
  const offSelected = value === null;

  return (
    <View style={styles.container} testID={testID}>
      <ThemedText variant="small" color="textSecondary">
        {t('How many days a week')}
      </ThemedText>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('How many days a week')}
        style={styles.group}>
        <View style={styles.grid}>
          {NORM_OPTIONS.map((days) => {
            const selected = value === days;
            return (
              <Pressable
                key={days}
                disabled={disabled}
                hitSlop={{ top: 2, bottom: 2 }}
                accessibilityRole="radio"
                accessibilityLabel={countOf(days, 'day')}
                accessibilityState={{ checked: selected, disabled }}
                onPress={() => onChange(days)}
                testID={`weekly-norm-${days}`}
                style={({ pressed }) => [
                  styles.option,
                  styles.dayOption,
                  {
                    height: theme.size.controlMd,
                    borderRadius: theme.radius.sm,
                    backgroundColor: selected
                      ? theme.colors.accentSoft
                      : theme.colors.backgroundElevated,
                    borderColor: selected ? theme.colors.accentPrimary : theme.colors.separator,
                    borderWidth: 2,
                    opacity: disabled ? 0.5 : pressed ? 0.78 : 1,
                  },
                  raised(selected, pressed),
                ]}>
                <ThemedText
                  variant="body"
                  style={[
                    styles.optionNum,
                    { color: selected ? theme.colors.accentPrimary : theme.colors.textPrimary },
                  ]}>
                  {days}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          disabled={disabled}
          hitSlop={{ top: 2, bottom: 2 }}
          accessibilityRole="radio"
          accessibilityLabel={t('No streak')}
          accessibilityState={{ checked: offSelected, disabled }}
          onPress={() => onChange(null)}
          testID="weekly-norm-off"
          style={({ pressed }) => [
            styles.option,
            styles.wideOption,
            {
              height: theme.size.controlMd,
              borderRadius: theme.radius.sm,
              backgroundColor: offSelected
                ? theme.colors.accentSoft
                : theme.colors.backgroundElevated,
              borderColor: offSelected ? theme.colors.accentPrimary : theme.colors.separator,
              borderWidth: 2,
              opacity: disabled ? 0.5 : pressed ? 0.78 : 1,
            },
            raised(offSelected, pressed),
          ]}>
          <ThemedText
            variant="label"
            style={{ color: offSelected ? theme.colors.accentPrimary : theme.colors.textSecondary }}>
            {t('No streak')}
          </ThemedText>
        </Pressable>
      </View>
      <ThemedText variant="caption" color="textSecondary" testID={`${testID}-help`}>
        {value === null
          ? t('Streak is not tracked for this track.')
          : t(
              'Streak continues while a week (Mon–Sun) reaches {{0}} with work on this track. You choose which days to rest.',
              countOf(value, 'day'),
            )}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  group: { gap: 10 },
  grid: { flexDirection: 'row', gap: 6 },
  option: { alignItems: 'center', justifyContent: 'center' },
  dayOption: { flex: 1 },
  wideOption: { width: '100%' },
  optionNum: { fontWeight: '600', fontVariant: ['tabular-nums'] },
});
