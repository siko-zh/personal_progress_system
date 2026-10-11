import { systemMessage, errorMessage } from '@/lib/i18n';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { SectionLabel } from '@/components/section-label';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { spacing } from '@/theme/spacing';
import { isoWeekdayName } from '@/lib/date';
import { useLocaleStore } from '@/store/locale';
import { getPlanningCopy } from '@/features/planning/copy';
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

function WindowList({ title, windows, locale }: { title: string; windows: ProposedWindowDto[]; locale: 'en' | 'ru' }) {
  if (windows.length === 0) return null;
  return (
    <View style={styles.group}>
      <SectionLabel>{title}</SectionLabel>
      {windows.map((window, index) => (
        <ThemedText
          key={`${window.dayOfWeek}-${window.startTime}-${index}`}
          variant="body"
          testID={`window-${title}-${index}`}>
          {isoWeekdayName(window.dayOfWeek, locale)} · {window.startTime.slice(0, 5)}–
          {window.endTime.slice(0, 5)}
          {window.title ? ` · ${window.title}` : ''}
        </ThemedText>
      ))}
    </View>
  );
}

export function AiAvailabilityScreen() {
  "use no memo"; // Server message translations follow the selected locale.
  const router = useRouter();
  const parse = useAvailabilityParse();
  const save = useSaveAvailability();
  const locale = useLocaleStore((state) => state.locale);
  const copy = getPlanningCopy(locale);
  const inputSchema = createInputSchema(copy.describeAvailability);
  const [proposal, setProposal] = useState<AvailabilityProposalDto | null>(null);
  const [proposalError, setProposalError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const { control, handleSubmit } = useForm<InputForm>({
    resolver: zodResolver(inputSchema),
    defaultValues: { text: '' },
  });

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
    save.mutate(proposal, {
      onSuccess: () => router.back(),
      onError: (error) => setServerError(error instanceof Error ? errorMessage(error) : copy.saveFailed),
    });
  };

  const onRetry = () => {
    setProposal(null);
    setProposalError(null);
    parse.reset();
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.list}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled">
        <SectionLabel>{copy.availabilityWithAi}</SectionLabel>
        <ThemedText variant="title">{copy.freeTimeQuestion}</ThemedText>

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

        {proposalError ? <ErrorView message={proposalError} onRetry={onRetry} /> : null}

        {proposal && !parse.isPending ? (
          <View style={styles.group}>
            <WindowList title={copy.availableWindows} windows={proposal.available} locale={locale} />
            <WindowList title={copy.preferredWindows} windows={proposal.preferred} locale={locale} />
            <WindowList title={copy.avoidWindows} windows={proposal.avoid} locale={locale} />
            <WindowList title={copy.fixedWindows} windows={proposal.fixed} locale={locale} />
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
          </View>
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
});
