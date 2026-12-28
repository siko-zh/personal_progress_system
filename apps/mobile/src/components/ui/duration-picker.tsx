import { Ionicons } from '@expo/vector-icons';
import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { keySurface } from '@/components/ui/tactile';
import { useTheme } from '@/hooks/use-theme';
import { withAppFont } from '@/theme/typography';
import { hapticSelection } from '@/lib/haptics';
import { formatMinutes, systemMessage, t, useTranslation } from '@/lib/i18n';

export type DurationPickerProps = {
  label: string;
  /** Numeric string (compatible with form state & validation, e.g. "45" or ""). */
  value: string;
  onChangeText: (next: string) => void;
  min?: number;
  max?: number;
  /** Increment/decrement step for +/- buttons and scrub ruler (minutes). */
  step?: number;
  /** Maximum value reachable directly on the visual ruler; larger values still work via +/typing. */
  rulerMax?: number;
  /** Quick 1-tap preset buttons (in minutes). */
  presets?: readonly number[];
  /** Show the interactive horizontal tick scrubber ruler. */
  showRuler?: boolean;
  /** Allow clearing the field back to "" (for optional durations). */
  optional?: boolean;
  placeholder?: string;
  hint?: string;
  error?: string;
  editable?: boolean;
  testID?: string;
};

const DEFAULT_PRESETS = [15, 25, 30, 45, 60, 90] as const;

function parseWhole(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function snap(value: number, step: number, min: number, max: number): number {
  const snapped = Math.round(value / step) * step;
  return clamp(snapped, min, max);
}

/**
 * Interactive tactile tick scrubber: drag horizontally or tap anywhere along the
 * scale to adjust minutes with discrete haptic detents per step.
 */
function DurationRuler({
  numericValue,
  min,
  max,
  step,
  disabled,
  onSelect,
  testID,
}: {
  numericValue: number | null;
  min: number;
  max: number;
  step: number;
  disabled: boolean;
  onSelect: (minutes: number) => void;
  testID?: string;
}) {
  const theme = useTheme();
  const [trackWidth, setTrackWidth] = useState(0);
  const trackRef = useRef<View>(null);
  const trackLeftRef = useRef<number | null>(null);
  const lastSnappedRef = useRef<number | null>(numericValue);

  useEffect(() => {
    lastSnappedRef.current = numericValue;
  }, [numericValue]);

  const span = Math.max(step, max - min);
  const current = numericValue === null ? null : clamp(numericValue, min, max);
  const ratio = current === null ? 0 : (current - min) / span;
  const ticks = useMemo(() => {
    const count = Math.min(37, Math.max(9, Math.round(span / step) + 1));
    return Array.from({ length: count }, (_, index) => {
      const value = min + (span * index) / (count - 1);
      const major = Math.round(value) % 30 === 0 || index === 0 || index === count - 1;
      const mid = !major && Math.round(value) % 15 === 0;
      return { index, major, mid, position: index / (count - 1) };
    });
  }, [min, span, step]);

  const applyFromLocalX = (localX: number) => {
    if (disabled || trackWidth <= 0) return;
    const pct = clamp(localX / trackWidth, 0, 1);
    const next = snap(min + pct * span, step, min, max);
    if (next !== lastSnappedRef.current) {
      lastSnappedRef.current = next;
      void hapticSelection();
      onSelect(next);
    }
  };

  const handleGrant = (event: GestureResponderEvent) => {
    trackRef.current?.measureInWindow((x) => {
      trackLeftRef.current = x;
    });
    applyFromLocalX(event.nativeEvent.locationX);
  };

  const handleMove = (event: GestureResponderEvent) => {
    const x =
      trackLeftRef.current !== null && Number.isFinite(event.nativeEvent.pageX)
        ? event.nativeEvent.pageX - trackLeftRef.current
        : event.nativeEvent.locationX;
    applyFromLocalX(x);
  };

  return (
    <View
      ref={trackRef}
      testID={testID}
      accessibilityRole="adjustable"
      accessibilityValue={{ min, max, now: current ?? min }}
      onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => !disabled}
      onMoveShouldSetResponder={() => !disabled}
      onResponderGrant={handleGrant}
      onResponderMove={handleMove}
      style={[styles.rulerWrap, { opacity: disabled ? 0.45 : 1 }]}>
      <View
        pointerEvents="none"
        style={[
          styles.rulerRail,
          { backgroundColor: theme.colors.progressTrack, borderRadius: theme.radius.full },
        ]}>
        <View
          style={[
            styles.rulerFill,
            {
              width: `${Math.round(ratio * 100)}%`,
              backgroundColor: theme.colors.accentPrimary,
              borderRadius: theme.radius.full,
            },
          ]}
        />
      </View>
      <View pointerEvents="none" style={styles.ticksRow}>
        {ticks.map((tick) => {
          const lit = current !== null && tick.position <= ratio + 0.005;
          return (
            <View
              key={tick.index}
              style={[
                styles.tick,
                {
                  height: tick.major ? 14 : tick.mid ? 10 : 6,
                  backgroundColor: lit
                    ? theme.colors.accentPrimary
                    : theme.colors.separator,
                },
              ]}
            />
          );
        })}
      </View>
      {current !== null && trackWidth > 0 ? (
        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              left: clamp(ratio * trackWidth - 10, 0, Math.max(0, trackWidth - 20)),
              backgroundColor: theme.colors.backgroundElevated,
              borderColor: theme.colors.accentPrimary,
            },
          ]}>
          <View style={[styles.thumbCore, { backgroundColor: theme.colors.accentPrimary }]} />
        </View>
      ) : null}
    </View>
  );
}

/**
 * Tactile duration input (PP2): large +/- stepper around a live editable minute
 * readout, optional draggable tick ruler, and 1-tap preset chips. Tapping the
 * number still lets the user type any exact value (keeping full testID parity).
 */
export const DurationPicker = forwardRef<TextInput, DurationPickerProps>(function DurationPicker(
  {
    label,
    value,
    onChangeText,
    min = 5,
    max = 1440,
    step = 5,
    rulerMax = 120,
    presets = DEFAULT_PRESETS,
    showRuler = true,
    optional = false,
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
  const [focused, setFocused] = useState(false);
  const reducedMotion = useReducedMotion();

  const numeric = parseWhole(value);
  const canDecrement = editable && (numeric === null ? false : numeric > min);
  const canIncrement = editable && (numeric === null ? true : numeric < max);
  const readable = numeric !== null && numeric >= 60 ? formatMinutes(numeric) : null;

  const commit = (next: number) => {
    void hapticSelection();
    onChangeText(String(clamp(next, min, max)));
  };

  const stepDown = () => {
    if (!editable) return;
    const base = numeric ?? parseWhole(placeholder ?? '') ?? presets[0] ?? min;
    const aligned = base % step === 0 ? base - step : Math.floor(base / step) * step;
    commit(Math.max(min, aligned));
  };

  const stepUp = () => {
    if (!editable) return;
    if (numeric === null) {
      commit(parseWhole(placeholder ?? '') ?? presets[0] ?? step);
      return;
    }
    const aligned = numeric % step === 0 ? numeric + step : Math.ceil(numeric / step) * step;
    commit(Math.min(max, aligned));
  };

  return (
    <View style={styles.field}>
      <View style={styles.headRow}>
        <ThemedText variant="small" color="textSecondary" style={styles.label}>
          {label}
        </ThemedText>
        <View style={styles.headMeta}>
          {readable ? (
            <ThemedText variant="caption" color="accentPrimary" style={styles.readable}>
              {readable}
            </ThemedText>
          ) : null}
          {optional && value.trim().length > 0 && editable ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Clear')}
              hitSlop={8}
              onPress={() => {
                void hapticSelection();
                onChangeText('');
              }}
              testID={testID ? `${testID}-clear` : undefined}>
              <ThemedText variant="caption" color="textTertiary" style={styles.clearLink}>
                {t('Clear')}
              </ThemedText>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.backgroundElevated,
            borderColor: error
              ? theme.colors.statusError
              : focused
                ? theme.colors.accentPrimary
                : theme.colors.separator,
            borderRadius: theme.radius.lg,
          },
        ]}>
        <View style={styles.stepperRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Decrease by {{0}} min', step)}
            disabled={!canDecrement}
            onPress={stepDown}
            testID={testID ? `${testID}-minus` : undefined}
            style={({ pressed }) => [
              styles.stepBtn,
              {
                borderRadius: theme.radius.md,
              },
              keySurface(theme, pressed && canDecrement, reducedMotion),
              !canDecrement && { opacity: 0.38 },
            ]}>
            <Ionicons name="remove" size={20} color={theme.colors.textPrimary} />
          </Pressable>

          <View style={styles.readout}>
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
                styles.valueInput,
                { color: theme.colors.textPrimary },
              ])}
            />
            <ThemedText variant="small" color="textSecondary" style={styles.unit}>
              {t('min')}
            </ThemedText>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Increase by {{0}} min', step)}
            disabled={!canIncrement}
            onPress={stepUp}
            testID={testID ? `${testID}-plus` : undefined}
            style={({ pressed }) => [
              styles.stepBtn,
              {
                borderRadius: theme.radius.md,
              },
              keySurface(theme, pressed && canIncrement, reducedMotion),
              !canIncrement && { opacity: 0.38 },
            ]}>
            <Ionicons name="add" size={20} color={theme.colors.textPrimary} />
          </Pressable>
        </View>

        {showRuler ? (
          <DurationRuler
            numericValue={numeric}
            min={min}
            max={Math.min(max, rulerMax)}
            step={step}
            disabled={!editable}
            onSelect={(next) => onChangeText(String(next))}
            testID={testID ? `${testID}-ruler` : undefined}
          />
        ) : null}

        {presets.length > 0 ? (
          <View style={styles.presets}>
            {presets.map((preset) => {
              const active = numeric === preset;
              return (
                <Pressable
                  key={preset}
                  disabled={!editable}
                  accessibilityRole="button"
                  accessibilityLabel={formatMinutes(preset)}
                  accessibilityState={{ selected: active }}
                  onPress={() => commit(preset)}
                  testID={testID ? `${testID}-preset-${preset}` : undefined}
                  style={({ pressed }) => [
                    styles.presetChip,
                    {
                      backgroundColor: active
                        ? theme.colors.accentSoft
                        : theme.colors.backgroundSecondary,
                      borderColor: active
                        ? theme.colors.accentPrimary
                        : 'transparent',
                      borderRadius: theme.radius.full,
                      opacity: !editable ? 0.45 : pressed ? 0.78 : 1,
                    },
                  ]}>
                  <ThemedText
                    variant="caption"
                    style={[
                      styles.presetText,
                      {
                        color: active
                          ? theme.colors.accentPrimary
                          : theme.colors.textSecondary,
                      },
                    ]}>
                    {preset >= 60 ? formatMinutes(preset) : `${preset}`}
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
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: { flexShrink: 1 },
  headMeta: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  readable: { fontWeight: '600', fontVariant: ['tabular-nums'] },
  clearLink: { fontWeight: '600' },
  card: {
    borderWidth: 2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stepBtn: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readout: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 4,
    minWidth: 0,
  },
  valueInput: {
    minWidth: 44,
    maxWidth: 96,
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  unit: { fontWeight: '600' },
  rulerWrap: {
    height: 30,
    justifyContent: 'center',
    position: 'relative',
  },
  rulerRail: {
    height: 4,
    width: '100%',
    overflow: 'hidden',
  },
  rulerFill: {
    height: 4,
  },
  ticksRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tick: {
    width: 2,
    borderRadius: 1,
  },
  thumb: {
    position: 'absolute',
    top: 5,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbCore: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  presets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetChip: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    minHeight: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetText: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
