import { errorMessage } from '@/lib/i18n';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Screen } from '@/components/ui/screen';
import { SectionLabel } from '@/components/section-label';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { spacing } from '@/theme/spacing';
import { isoWeekdayName } from '@/lib/date';
import { useLocaleStore } from '@/store/locale';
import { getPlanningCopy } from '@/features/planning/copy';
import { useSaveManualAvailability } from '@/features/planning/use-planning';
import type { LocalAvailabilityKind } from '@/local-data/planning';

const createManualSchema = (copy: ReturnType<typeof getPlanningCopy>) => z.object({
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, copy.timeFormat),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, copy.timeFormat),
}).refine((value) => value.endTime > value.startTime, {
  path: ['endTime'],
  message: copy.endAfterStart,
});

type ManualForm = z.infer<ReturnType<typeof createManualSchema>>;

export function AiAvailabilityScreen() {
  "use no memo"; // Server message translations follow the selected locale.
  const saveManual = useSaveManualAvailability();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const manualSchema = createManualSchema(copy);
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [kind, setKind] = useState<LocalAvailabilityKind>('AVAILABLE');
  const [manualSaved, setManualSaved] = useState(false);
  const {
    control: manualControl,
    handleSubmit: handleManualSubmit,
    formState: { errors: manualErrors },
  } = useForm<ManualForm>({
    resolver: zodResolver(manualSchema),
    defaultValues: { startTime: '09:00', endTime: '17:00' },
  });

  const onSaveManual = (values: ManualForm) => {
    setManualSaved(false);
    saveManual.mutate(
      { dayOfWeek, kind, ...values },
      { onSuccess: () => setManualSaved(true) },
    );
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.list}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled">
        <SectionLabel>{copy.manualAvailability}</SectionLabel>
        <ThemedText variant="title">{copy.freeTimeQuestion}</ThemedText>
        <ThemedText variant="small" color="textSecondary">
          {copy.manualAvailabilityHint}
        </ThemedText>
        <View style={styles.dayGrid}>
          {[1, 2, 3, 4, 5, 6, 7].map((day) => (
            <Button
              key={day}
              title={isoWeekdayName(day, locale)}
              variant={dayOfWeek === day ? 'primary' : 'secondary'}
              size="sm"
              onPress={() => setDayOfWeek(day)}
              style={styles.dayButton}
              testID={`manual-availability-day-${day}`}
            />
          ))}
        </View>
        <ThemedText variant="small" color="textSecondary">{copy.windowKind}</ThemedText>
        <SegmentedControl
          value={kind}
          onChange={setKind}
          options={[
            { value: 'AVAILABLE', label: copy.availableWindows },
            { value: 'PREFERRED', label: copy.preferredWindows },
            { value: 'AVOID', label: copy.avoidWindows },
          ]}
          testID="manual-availability-kind"
        />
        <View style={styles.row}>
          <View style={styles.flex}>
            <Controller
              control={manualControl}
              name="startTime"
              render={({ field }) => (
                <TextField
                  label={copy.startTime}
                  value={field.value}
                  onChangeText={field.onChange}
                  error={manualErrors.startTime?.message}
                  testID="manual-availability-start"
                />
              )}
            />
          </View>
          <View style={styles.flex}>
            <Controller
              control={manualControl}
              name="endTime"
              render={({ field }) => (
                <TextField
                  label={copy.endTime}
                  value={field.value}
                  onChangeText={field.onChange}
                  error={manualErrors.endTime?.message}
                  testID="manual-availability-end"
                />
              )}
            />
          </View>
        </View>
        {saveManual.isError ? (
          <ThemedText variant="small" color="statusError">
            {saveManual.error instanceof Error ? errorMessage(saveManual.error) : copy.saveFailed}
          </ThemedText>
        ) : null}
        {manualSaved ? (
          <ThemedText variant="small" color="statusSuccess">{copy.windowSaved}</ThemedText>
        ) : null}
        <Button
          title={copy.saveWindow}
          onPress={handleManualSubmit(onSaveManual)}
          loading={saveManual.isPending}
          testID="manual-availability-save"
        />

      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm2,
    paddingBottom: spacing.md,
  },
  group: {
    gap: spacing.sm,
  },
  aiSection: {
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  dayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  dayButton: {
    flexBasis: '30%',
    flexGrow: 1,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
});
