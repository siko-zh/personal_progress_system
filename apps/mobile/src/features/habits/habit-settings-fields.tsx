import { useState } from 'react';
import { Controller, useWatch, type Control, type FieldErrors } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/design';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { DurationPicker } from '@/components/ui/duration-picker';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { StepperField } from '@/components/ui/stepper-field';
import { isoWeekdayShort } from '@/lib/date';
import { systemMessage, t, useTranslation } from '@/lib/i18n';
import { spacing } from '@/theme/spacing';
import type { HabitCadenceKind, HabitForm, HabitKind } from './validation';

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

function kindLabel(kind: HabitKind): string {
  if (kind === 'COUNT') return t('Times');
  if (kind === 'BOOLEAN') return t('Yes / no');
  return t('Minutes');
}

function cadenceSummary(values: Pick<HabitForm, 'cadence' | 'timesPerWeek' | 'timesPerMonth' | 'weekdays'>): string {
  switch (values.cadence) {
    case 'WEEKLY_TIMES':
      return t('{{0}} days a week', values.timesPerWeek);
    case 'WEEKDAYS':
      return values.weekdays.map(isoWeekdayShort).join(', ') || t('Chosen days');
    case 'MONTHLY_TIMES':
      return t('{{0}} days a month', values.timesPerMonth);
    default:
      return t('Every day');
  }
}

/** Normal and minimum targets in the unit of the habit type; yes/no has none. */
export function HabitTargetFields({
  control,
  errors,
  placeholders,
}: {
  control: Control<HabitForm>;
  errors: FieldErrors<HabitForm>;
  placeholders?: { normal: string; minimum: string };
}) {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const kind = useWatch({ control, name: 'kind' });
  if (kind === 'BOOLEAN') return null;
  const time = kind === 'TIME';
  return (
    <>
      <Controller
        control={control}
        name="normalMinutes"
        render={({ field: { value, onChange, ref } }) =>
          time ? (
            <DurationPicker
              ref={ref}
              label={t('Normal day (minutes)')}
              value={value}
              onChangeText={onChange}
              placeholder={placeholders?.normal}
              min={5}
              max={1440}
              step={5}
              rulerMax={120}
              presets={[15, 20, 30, 45, 60, 90]}
              error={errors.normalMinutes?.message}
              testID="habit-normal"
            />
          ) : (
            <StepperField
              ref={ref}
              label={t('Normal day (times)')}
              value={value}
              onChangeText={onChange}
              placeholder={placeholders?.normal}
              min={1}
              max={999}
              step={1}
              presets={[1, 2, 3, 5, 10]}
              error={errors.normalMinutes?.message}
              testID="habit-normal"
            />
          )
        }
      />
      <Controller
        control={control}
        name="minimumMinutes"
        render={({ field: { value, onChange, ref } }) =>
          time ? (
            <DurationPicker
              ref={ref}
              label={t('Minimum day (minutes)')}
              value={value}
              onChangeText={onChange}
              placeholder={placeholders?.minimum}
              min={1}
              max={1440}
              step={5}
              showRuler={false}
              presets={[5, 10, 15, 20, 30]}
              error={errors.minimumMinutes?.message}
              testID="habit-minimum"
            />
          ) : (
            <StepperField
              ref={ref}
              label={t('Minimum day (times)')}
              value={value}
              onChangeText={onChange}
              placeholder={placeholders?.minimum}
              min={1}
              max={999}
              step={1}
              presets={[1, 2, 3, 5]}
              error={errors.minimumMinutes?.message}
              testID="habit-minimum"
            />
          )
        }
      />
    </>
  );
}

/** Collapsed "Advanced" block (§48.4): how the habit is measured and how often. */
export function HabitAdvancedFields({
  control,
  errors,
  allowMonthly = false,
}: {
  control: Control<HabitForm>;
  errors: FieldErrors<HabitForm>;
  allowMonthly?: boolean;
}) {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const [open, setOpen] = useState(false);
  const values = useWatch({ control });
  const kind = (values.kind ?? 'TIME') as HabitKind;
  const cadence = (values.cadence ?? 'DAILY') as HabitCadenceKind;
  const hasError = Boolean(errors.timesPerWeek || errors.timesPerMonth || errors.weekdays);
  const expanded = open || hasError;
  const cadenceOptions: { value: HabitCadenceKind; label: string }[] = [
    { value: 'DAILY', label: t('Every day') },
    { value: 'WEEKLY_TIMES', label: t('Days a week') },
    { value: 'WEEKDAYS', label: t('Chosen days') },
    ...(allowMonthly || cadence === 'MONTHLY_TIMES'
      ? [{ value: 'MONTHLY_TIMES' as const, label: t('Days a month') }]
      : []),
  ];

  return (
    <View style={styles.block} testID="habit-advanced">
      <Button
        title={`${t('Advanced')} · ${kindLabel(kind)} · ${cadenceSummary({
          cadence,
          timesPerWeek: values.timesPerWeek ?? '',
          timesPerMonth: values.timesPerMonth ?? '',
          weekdays: values.weekdays ?? [],
        })}`}
        variant="quiet"
        size="sm"
        onPress={() => setOpen(!expanded)}
        testID="habit-advanced-toggle"
      />
      {expanded ? (
        <View style={styles.block}>
          <ThemedText variant="small" color="textSecondary">{t('How to count it')}</ThemedText>
          <Controller
            control={control}
            name="kind"
            render={({ field: { value, onChange } }) => (
              <SegmentedControl
                options={[
                  { value: 'TIME', label: t('Minutes') },
                  { value: 'COUNT', label: t('Times') },
                  { value: 'BOOLEAN', label: t('Yes / no') },
                ]}
                value={value}
                onChange={onChange}
                testID="habit-kind"
              />
            )}
          />
          <ThemedText variant="small" color="textSecondary">{t('How often')}</ThemedText>
          <Controller
            control={control}
            name="cadence"
            render={({ field: { value, onChange } }) => (
              <SegmentedControl options={cadenceOptions} value={value} onChange={onChange} testID="habit-cadence" />
            )}
          />
          {cadence === 'WEEKLY_TIMES' ? (
            <Controller
              control={control}
              name="timesPerWeek"
              render={({ field: { value, onChange, ref } }) => (
                <StepperField
                  ref={ref}
                  label={t('Days per week')}
                  value={value}
                  onChangeText={onChange}
                  min={1}
                  max={7}
                  step={1}
                  presets={[1, 2, 3, 4, 5, 6, 7]}
                  error={errors.timesPerWeek?.message}
                  testID="habit-times-per-week"
                />
              )}
            />
          ) : null}
          {cadence === 'MONTHLY_TIMES' ? (
            <Controller
              control={control}
              name="timesPerMonth"
              render={({ field: { value, onChange, ref } }) => (
                <StepperField
                  ref={ref}
                  label={t('Days per month')}
                  value={value}
                  onChangeText={onChange}
                  min={1}
                  max={31}
                  step={1}
                  presets={[5, 10, 15, 20, 25]}
                  error={errors.timesPerMonth?.message}
                  testID="habit-times-per-month"
                />
              )}
            />
          ) : null}
          {cadence === 'WEEKDAYS' ? (
            <Controller
              control={control}
              name="weekdays"
              render={({ field: { value, onChange } }) => (
                <View style={styles.weekdays}>
                  {WEEKDAYS.map((day) => {
                    const selected = value.includes(day);
                    return (
                      <Chip
                        key={day}
                        label={isoWeekdayShort(day)}
                        selected={selected}
                        tone={selected ? 'accent' : 'neutral'}
                        onPress={() =>
                          onChange(selected ? value.filter((item) => item !== day) : [...value, day].sort())
                        }
                        testID={`habit-weekday-${day}`}
                      />
                    );
                  })}
                </View>
              )}
            />
          ) : null}
          {errors.weekdays?.message ? (
            <ThemedText variant="small" color="statusError">{systemMessage(errors.weekdays.message)}</ThemedText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm2 },
  weekdays: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
