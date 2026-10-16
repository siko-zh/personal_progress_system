import { systemMessage, errorMessage } from '@/lib/i18n';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { SectionLabel } from '@/components/section-label';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { spacing } from '@/theme/spacing';
import { isoWeekdayName } from '@/lib/date';
import { useLocaleStore } from '@/store/locale';
import { getPlanningCopy } from '@/features/planning/copy';
import { useSaveManualAvailability } from '@/features/planning/use-planning';
import type { LocalAvailabilityKind } from '@/local-data/planning';
import { AiNotConfiguredError } from '@/local-data/ai/model';
import { validateAvailabilityProposal } from '@/local-data/ai/proposals';
import { useAiAssistantAvailable } from './availability';
import { ProposalFields } from './proposal-fields';
import {
  useAvailabilityParse,
  useSaveAvailability,
  type AvailabilityProposalDto,
  type ProposedWindowDto,
} from './use-ai';

const createInputSchema = (message: string) => z.object({
  text: z.string().trim().min(1, message).max(4000),
});

type InputForm = z.infer<ReturnType<typeof createInputSchema>>;

const createManualSchema = (copy: ReturnType<typeof getPlanningCopy>) => z.object({
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, copy.timeFormat),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, copy.timeFormat),
}).refine((value) => value.endTime > value.startTime, {
  path: ['endTime'],
  message: copy.endAfterStart,
});

type ManualForm = z.infer<ReturnType<typeof createManualSchema>>;

function WindowList({ title, windows, locale, edit }: { title: string; windows: ProposedWindowDto[]; locale: 'en' | 'ru'; edit?: (index: number, value: ProposedWindowDto) => void }) {
  if (windows.length === 0) return null;
  return (
    <View style={styles.group}>
      <SectionLabel>{title}</SectionLabel>
      {windows.map((window, index) => (
        <View key={index}>
        <ThemedText
          key={`${window.dayOfWeek}-${window.startTime}-${index}`}
          variant="body"
          testID={`window-${title}-${index}`}>
          {isoWeekdayName(window.dayOfWeek, locale)} · {window.startTime.slice(0, 5)}–
          {window.endTime.slice(0, 5)}
          {window.title ? ` · ${window.title}` : ''}
        </ThemedText>
        {edit ? <ProposalFields values={{ dayOfWeek: window.dayOfWeek, startTime: window.startTime, endTime: window.endTime, ...(window.title ? { title: window.title } : {}) }} prefix={`availability-${title}-${index}`} onChange={(value) => edit(index, value as ProposedWindowDto)} /> : null}
        </View>
      ))}
    </View>
  );
}

export function AiAvailabilityScreen() {
  "use no memo"; // Server message translations follow the selected locale.
  const aiAvailable = useAiAssistantAvailable();
  const router = useRouter();
  const parse = useAvailabilityParse();
  const save = useSaveAvailability();
  const saveManual = useSaveManualAvailability();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const inputSchema = createInputSchema(copy.describeAvailability);
  const manualSchema = createManualSchema(copy);
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [kind, setKind] = useState<LocalAvailabilityKind>('AVAILABLE');
  const [manualSaved, setManualSaved] = useState(false);
  const [editing, setEditing] = useState(false);
  const [proposal, setProposal] = useState<AvailabilityProposalDto | null>(null);
  const [proposalError, setProposalError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const { control, handleSubmit } = useForm<InputForm>({
    resolver: zodResolver(inputSchema),
    defaultValues: { text: '' },
  });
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

  const onSubmit = (values: InputForm) => {
    setProposalError(null);
    setProposal(null);
    parse.mutate(values.text, {
      onSuccess: (response) => setProposal(response),
      onError: (error) =>
        setProposalError(error instanceof Error ? errorMessage(error) : copy.requestFailed),
    });
  };

  const onSave = () => {
    if (!proposal) return;
    setServerError(null);
    let validated: AvailabilityProposalDto;
    try {
      // An unnamed fixed commitment may be represented by an empty label.
      validated = validateAvailabilityProposal(JSON.stringify({ ...proposal,
        fixed: proposal.fixed.map((window) => ({ ...window, title: window.title || undefined })),
      }));
    } catch (error) {
      setServerError(error instanceof Error ? errorMessage(error) : copy.saveFailed);
      return;
    }
    save.mutate(validated, {
      onSuccess: () => router.back(),
      onError: (error) => setServerError(error instanceof Error ? errorMessage(error) : copy.saveFailed),
    });
  };

  const onRetry = () => {
    setProposal(null);
    setProposalError(null);
    parse.reset();
  };
  const editWindow = (field: 'available' | 'preferred' | 'avoid' | 'fixed') =>
    editing ? (index: number, value: ProposedWindowDto) => setProposal((current) => current ? {
      ...current, [field]: current[field].map((window, position) => position === index ? value : window),
    } : null) : undefined;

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

        {aiAvailable ? (
          <>
            <View style={styles.aiSection}>
              <SectionLabel>{copy.aiOptional}</SectionLabel>
              <ThemedText variant="small" color="textSecondary">{copy.aiNetworkNotice}</ThemedText>
            </View>

            <Controller
              control={control}
              name="text"
              render={({ field: { value, onChange } }) => (
                <TextField
                  label={copy.describeOwnWords}
                  value={value}
                  onChangeText={onChange}
                  placeholder={copy.availabilityPlaceholder}
                  testID="ai-availability-input"
                />
              )}
            />
            <Button
              title={copy.understandSchedule}
              onPress={handleSubmit(onSubmit)}
              loading={parse.isPending}
              testID="ai-availability-submit"
            />

            {parse.isPending ? (
              <LoadingView text={copy.findingWindows} />
            ) : null}

            {proposalError ? (
              <ErrorView
                message={proposalError}
                // Retrying cannot help when no relay is set up on this device.
                onRetry={parse.error instanceof AiNotConfiguredError ? undefined : onRetry}
              />
            ) : null}

            {proposal && !parse.isPending ? (
              <View style={styles.group}>
                <WindowList title={copy.availableWindows} windows={proposal.available} locale={locale} edit={editWindow('available')} />
                <WindowList title={copy.preferredWindows} windows={proposal.preferred} locale={locale} edit={editWindow('preferred')} />
                <WindowList title={copy.avoidWindows} windows={proposal.avoid} locale={locale} edit={editWindow('avoid')} />
                <WindowList title={copy.fixedWindows} windows={proposal.fixed} locale={locale} edit={editWindow('fixed')} />
                {proposal.constraints.map((constraint) => (
                  <ThemedText key={systemMessage(constraint)} variant="small" color="textSecondary">
                    {systemMessage(constraint)}
                  </ThemedText>
                ))}
                {serverError ? (
                  <ThemedText variant="small" color="statusError">
                    {serverError}
                  </ThemedText>
                ) : null}
                <Button
                  title={copy.saveAvailability}
                  onPress={onSave}
                  loading={save.isPending}
                  testID="availability-save"
                />
                <Button title={copy.edit} variant="secondary" onPress={() => setEditing(true)} testID="availability-edit" />
                <Button title={copy.reject} variant="ghost" onPress={() => setProposal(null)} disabled={save.isPending} testID="availability-reject" />
              </View>
            ) : null}
          </>
        ) : null}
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
