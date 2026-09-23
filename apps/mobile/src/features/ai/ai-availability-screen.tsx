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
import {
  useAvailabilityParse,
  useSaveAvailability,
  type AvailabilityProposalDto,
  type ProposedWindowDto,
} from './use-ai';

const inputSchema = z.object({
  text: z.string().trim().min(1, 'Describe when you are usually free').max(4000),
});

type InputForm = z.infer<typeof inputSchema>;

function WindowList({ title, windows }: { title: string; windows: ProposedWindowDto[] }) {
  if (windows.length === 0) return null;
  return (
    <View style={styles.group}>
      <SectionLabel>{title}</SectionLabel>
      {windows.map((window, index) => (
        <ThemedText
          key={`${window.dayOfWeek}-${window.startTime}-${index}`}
          variant="body"
          testID={`window-${title}-${index}`}>
          {isoWeekdayName(window.dayOfWeek)} · {window.startTime.slice(0, 5)}–
          {window.endTime.slice(0, 5)}
          {window.title ? ` · ${window.title}` : ''}
        </ThemedText>
      ))}
    </View>
  );
}

export function AiAvailabilityScreen() {
  const router = useRouter();
  const parse = useAvailabilityParse();
  const save = useSaveAvailability();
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
        setProposalError(error instanceof Error ? error.message : 'Request failed'),
    });
  };

  const onSave = () => {
    if (!proposal) return;
    setServerError(null);
    save.mutate(proposal, {
      onSuccess: () => router.back(),
      onError: (error) => setServerError(error instanceof Error ? error.message : 'Save failed'),
    });
  };

  const onRetry = () => {
    setProposal(null);
    setProposalError(null);
    parse.reset();
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <SectionLabel>Availability with AI</SectionLabel>
        <ThemedText variant="title">When do you usually have free time?</ThemedText>

        <Controller
          control={control}
          name="text"
          render={({ field: { value, onChange } }) => (
            <TextField
              label="Describe it in your own words"
              value={value}
              onChangeText={onChange}
              placeholder="Monday free after 13:00, Wednesday after 17:30…"
              testID="ai-availability-input"
            />
          )}
        />
        <Button
          title="Understand my schedule"
          onPress={handleSubmit(onSubmit)}
          loading={parse.isPending}
          testID="ai-availability-submit"
        />

        {parse.isPending ? (
          <LoadingView text="Finding suitable time windows…" />
        ) : null}

        {proposalError ? <ErrorView message={proposalError} onRetry={onRetry} /> : null}

        {proposal && !parse.isPending ? (
          <View style={styles.group}>
            <WindowList title="Available" windows={proposal.available} />
            <WindowList title="Preferred" windows={proposal.preferred} />
            <WindowList title="Avoid" windows={proposal.avoid} />
            <WindowList title="Fixed" windows={proposal.fixed} />
            {proposal.constraints.map((constraint) => (
              <ThemedText key={constraint} variant="small" color="textSecondary">
                {constraint}
              </ThemedText>
            ))}
            {serverError ? (
              <ThemedText variant="small" color="statusError">
                {serverError}
              </ThemedText>
            ) : null}
            <Button
              title="Save availability"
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
