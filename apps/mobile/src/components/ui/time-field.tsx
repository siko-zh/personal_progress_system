import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { keySurface } from '@/components/ui/tactile';
import { useTheme } from '@/hooks/use-theme';
import { withAppFont } from '@/theme/typography';
import { hapticSelection } from '@/lib/haptics';
import { formatMinutes, systemMessage, t, useTranslation } from '@/lib/i18n';
import type { TextFieldProps } from './text-field';

/** A 24-hour "HH:mm" time. */
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "1830" → "18:30": digits only, the colon is added while typing. */
export function formatTimeInput(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
}

const MINUTES_PER_DAY = 24 * 60;
const STEP_MINUTES = 15;
const QUICK_TIMES = ['09:00', '13:00', '18:00', '21:00'] as const;
const PICKER_HOURS = [
  6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 0, 1, 2, 3, 4, 5,
] as const;
const PICKER_MINUTES = [0, 15, 30, 45] as const;

export function parseTimeToMinutes(value: string): number | null {
  if (!TIME_PATTERN.test(value.trim())) return null;
  const [hours, minutes] = value.trim().split(':').map(Number);
  return hours * 60 + minutes;
}

export function minutesToTimeString(totalMinutes: number): string {
  const wrapped = ((totalMinutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hours = Math.floor(wrapped / 60);
  const minutes = wrapped % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export type TimeFieldProps = Omit<TextFieldProps, 'keyboardType' | 'selectTextOnFocus'> & {
  /** Compact mode for side-by-side Start/End pairs (hides the inline quick-pick drawer). */
  compact?: boolean;
  /** Allow clearing back to "" (for optional start times). */
  optional?: boolean;
};

/**
 * Interactive 24-hour HH:mm picker: +/- 15 min tactile steppers around a directly
 * editable HH:mm readout, plus an expandable inline hour/minute selector in full-width mode.
 */
export function TimeField({
  label,
  value,
  onChangeText,
  placeholder,
  hint,
  error,
  editable = true,
  compact = false,
  optional = false,
  testID,
}: TimeFieldProps) {
  'use no memo'; // Copy follows the current language.
  useTranslation();
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const reducedMotion = useReducedMotion();

  const currentMinutes = parseTimeToMinutes(value);
  const currentHour = currentMinutes === null ? null : Math.floor(currentMinutes / 60);
  const currentMin = currentMinutes === null ? null : currentMinutes % 60;

  const commitMinutes = (total: number) => {
    void hapticSelection();
    onChangeText(minutesToTimeString(total));
  };

  const nudge = (delta: number) => {
    if (!editable) return;
    if (currentMinutes === null) {
      const fallback = parseTimeToMinutes(placeholder ?? '') ?? 9 * 60;
      commitMinutes(fallback);
      return;
    }
    const aligned =
      delta > 0
        ? Math.floor(currentMinutes / STEP_MINUTES) * STEP_MINUTES + STEP_MINUTES
        : Math.ceil(currentMinutes / STEP_MINUTES) * STEP_MINUTES - STEP_MINUTES;
    commitMinutes(aligned);
  };

  const btnSize = compact ? 30 : 38;

  return (
    <View style={styles.field}>
      <View style={styles.headRow}>
        <ThemedText variant="small" color="textSecondary" numberOfLines={1} style={styles.label}>
          {label}
        </ThemedText>
        {optional && value.trim().length > 0 && editable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Clear')}
            hitSlop={8}
            onPress={() => {
              void hapticSelection();
              onChangeText('');
              setPickerOpen(false);
            }}
            testID={testID ? `${testID}-clear` : undefined}>
            <ThemedText variant="caption" color="textTertiary" style={styles.clearLink}>
              {t('Clear')}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>

      <View
        style={[
          styles.surface,
          compact && styles.surfaceCompact,
          {
            backgroundColor: theme.colors.backgroundElevated,
            borderColor: error
              ? theme.colors.statusError
              : focused || pickerOpen
                ? theme.colors.accentPrimary
                : theme.colors.separator,
            borderRadius: theme.radius.md,
          },
        ]}>
        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Earlier by 15 min')}
            disabled={!editable}
            hitSlop={compact ? 6 : 2}
            onPress={() => nudge(-STEP_MINUTES)}
            testID={testID ? `${testID}-minus` : undefined}
            style={({ pressed }) => [
              styles.btn,
              {
                width: btnSize,
                height: btnSize,
                borderRadius: theme.radius.sm,
              },
              keySurface(theme, pressed && editable, reducedMotion),
              !editable && { opacity: 0.36 },
            ]}>
            <Ionicons name="remove" size={compact ? 15 : 18} color={theme.colors.textPrimary} />
          </Pressable>

          <TextInput
            value={value}
            onChangeText={(text) => onChangeText(formatTimeInput(text))}
            placeholder={placeholder ?? '18:30'}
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

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Later by 15 min')}
            disabled={!editable}
            hitSlop={compact ? 6 : 2}
            onPress={() => nudge(STEP_MINUTES)}
            testID={testID ? `${testID}-plus` : undefined}
            style={({ pressed }) => [
              styles.btn,
              {
                width: btnSize,
                height: btnSize,
                borderRadius: theme.radius.sm,
              },
              keySurface(theme, pressed && editable, reducedMotion),
              !editable && { opacity: 0.36 },
            ]}>
            <Ionicons name="add" size={compact ? 15 : 18} color={theme.colors.textPrimary} />
          </Pressable>

          {!compact ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Choose time')}
              accessibilityState={{ expanded: pickerOpen }}
              disabled={!editable}
              onPress={() => {
                void hapticSelection();
                setPickerOpen((open) => !open);
              }}
              testID={testID ? `${testID}-picker-toggle` : undefined}
              style={({ pressed }) => [
                styles.btn,
                {
                  width: btnSize,
                  height: btnSize,
                  borderRadius: theme.radius.sm,
                },
                keySurface(theme, pressed && editable, reducedMotion),
                pickerOpen && { backgroundColor: theme.colors.accentSoft },
                !editable && { opacity: 0.36 },
              ]}>
              <Ionicons
                name={pickerOpen ? 'chevron-up' : 'time-outline'}
                size={18}
                color={pickerOpen ? theme.colors.accentPrimary : theme.colors.accentPrimary}
              />
            </Pressable>
          ) : null}
        </View>

        {!compact && pickerOpen ? (
          <View
            style={[styles.drawer, { borderTopColor: theme.colors.separator }]}
            testID={testID ? `${testID}-drawer` : undefined}>
            <View style={styles.quickRow}>
              {QUICK_TIMES.map((preset) => {
                const active = value.trim() === preset;
                return (
                  <Pressable
                    key={preset}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      void hapticSelection();
                      onChangeText(preset);
                    }}
                    testID={testID ? `${testID}-quick-${preset}` : undefined}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: active
                          ? theme.colors.accentSoft
                          : theme.colors.backgroundSecondary,
                        borderColor: active ? theme.colors.accentPrimary : 'transparent',
                        borderRadius: theme.radius.full,
                      },
                    ]}>
                    <ThemedText
                      variant="caption"
                      style={[
                        styles.pillText,
                        { color: active ? theme.colors.accentPrimary : theme.colors.textSecondary },
                      ]}>
                      {preset}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.hourScroll}>
              {PICKER_HOURS.map((hour) => {
                const active = currentHour === hour;
                return (
                  <Pressable
                    key={hour}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => commitMinutes(hour * 60 + (currentMin ?? 0))}
                    testID={testID ? `${testID}-hour-${hour}` : undefined}
                    style={[
                      styles.hourChip,
                      {
                        backgroundColor: active
                          ? theme.colors.accentSoft
                          : theme.colors.backgroundSecondary,
                        borderColor: active ? theme.colors.accentPrimary : 'transparent',
                        borderRadius: theme.radius.sm,
                      },
                    ]}>
                    <ThemedText
                      variant="caption"
                      style={[
                        styles.pillText,
                        { color: active ? theme.colors.accentPrimary : theme.colors.textPrimary },
                      ]}>
                      {String(hour).padStart(2, '0')}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.minuteRow}>
              {PICKER_MINUTES.map((minute) => {
                const active = currentMin === minute && currentHour !== null;
                return (
                  <Pressable
                    key={minute}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => commitMinutes((currentHour ?? 9) * 60 + minute)}
                    testID={testID ? `${testID}-minute-${minute}` : undefined}
                    style={[
                      styles.minuteChip,
                      {
                        backgroundColor: active
                          ? theme.colors.accentSoft
                          : theme.colors.backgroundSecondary,
                        borderColor: active ? theme.colors.accentPrimary : 'transparent',
                        borderRadius: theme.radius.sm,
                      },
                    ]}>
                    <ThemedText
                      variant="caption"
                      style={[
                        styles.pillText,
                        { color: active ? theme.colors.accentPrimary : theme.colors.textSecondary },
                      ]}>
                      :{String(minute).padStart(2, '0')}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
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
}

const RANGE_PRESETS = [
  { key: 'morning', start: '09:00', end: '12:00' },
  { key: 'afternoon', start: '13:00', end: '17:00' },
  { key: 'evening', start: '18:00', end: '21:00' },
] as const;

/** Quick 1-tap time-window pills + live duration summary under paired Start/End TimeFields. */
export function TimeRangePresets({
  startTime,
  endTime,
  onSelect,
  testID,
}: {
  startTime: string;
  endTime: string;
  onSelect: (start: string, end: string) => void;
  testID?: string;
}) {
  'use no memo'; // Copy follows the current language.
  useTranslation();
  const theme = useTheme();
  const startMin = parseTimeToMinutes(startTime);
  const endMin = parseTimeToMinutes(endTime);
  const duration = startMin !== null && endMin !== null && endMin > startMin ? endMin - startMin : null;

  return (
    <View style={styles.rangeWrap} testID={testID}>
      <View style={styles.quickRow}>
        {RANGE_PRESETS.map((preset) => {
          const active = startTime.trim() === preset.start && endTime.trim() === preset.end;
          return (
            <Pressable
              key={preset.key}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                void hapticSelection();
                onSelect(preset.start, preset.end);
              }}
              testID={testID ? `${testID}-${preset.key}` : undefined}
              style={[
                styles.pill,
                {
                  backgroundColor: active
                    ? theme.colors.accentSoft
                    : theme.colors.backgroundSecondary,
                  borderColor: active ? theme.colors.accentPrimary : 'transparent',
                  borderRadius: theme.radius.full,
                },
              ]}>
              <ThemedText
                variant="caption"
                style={[
                  styles.pillText,
                  { color: active ? theme.colors.accentPrimary : theme.colors.textSecondary },
                ]}>
                {`${preset.start}–${preset.end}`}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
      {duration !== null ? (
        <ThemedText variant="caption" color="textTertiary" style={styles.rangeDuration}>
          {t('Interval: {{0}}', formatMinutes(duration))}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  rangeWrap: { gap: 6 },
  rangeDuration: { fontVariant: ['tabular-nums'] },
  field: { gap: 6 },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: { flexShrink: 1 },
  clearLink: { fontWeight: '600' },
  surface: {
    borderWidth: 2,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 10,
  },
  surfaceCompact: {
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  btn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    minWidth: 52,
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    paddingVertical: 2,
    paddingHorizontal: 2,
  },
  inputCompact: {
    fontSize: 15,
    minWidth: 46,
  },
  drawer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    gap: 8,
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  pill: {
    flexGrow: 1,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    minHeight: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  hourScroll: {
    gap: 6,
    paddingVertical: 2,
  },
  hourChip: {
    minWidth: 34,
    height: 32,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  minuteRow: {
    flexDirection: 'row',
    gap: 6,
  },
  minuteChip: {
    flex: 1,
    height: 32,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
