import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { SectionLabel } from '@/components/section-label';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { hapticSuccess } from '@/lib/haptics';
import { spacing } from '@/theme/spacing';
import { useAbandonSession, useCompleteSession } from './use-today';

const resultSchema = z.object({
  result: z.string().trim().max(2000, 'Keep it under 2000 characters').optional(),
});

type ResultForm = z.infer<typeof resultSchema>;

export function SessionCompleteScreen() {
  const router = useRouter();
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const completeSession = useCompleteSession();
  const abandonSession = useAbandonSession();
  const [serverError, setServerError] = useState<string | null>(null);
  const { control, handleSubmit } = useForm<ResultForm>({
    resolver: zodResolver(resultSchema),
    defaultValues: { result: '' },
  });
  const busy = completeSession.isPending || abandonSession.isPending;

  const onSave = (values: ResultForm) => {
    if (!sessionId) return;
    setServerError(null);
    completeSession.mutate(
      { sessionId, resultNote: values.result || undefined },
      {
        onSuccess: () => {
          void hapticSuccess();
          router.back();
        },
        onError: (error) => setServerError(error instanceof Error ? error.message : 'Save failed'),
      },
    );
  };

  const onDiscard = () => {
    if (!sessionId) return;
    setServerError(null);
    abandonSession.mutate(sessionId, {
      onSuccess: () => router.back(),
      onError: (error) => setServerError(error instanceof Error ? error.message : 'Discard failed'),
    });
  };

  return (
    <Screen>
      <View style={styles.container}>
        <SectionLabel>Finish session</SectionLabel>
        <ThemedText variant="title">What did you accomplish?</ThemedText>
        <Controller
          control={control}
          name="result"
          render={({ field: { value, onChange } }) => (
            <TextField
              label="Result (optional)"
              value={value ?? ''}
              onChangeText={onChange}
              placeholder="Implemented JWT authentication"
              testID="session-result"
            />
          )}
        />
        {serverError ? (
          <ThemedText variant="small" color="statusError">
            {serverError}
          </ThemedText>
        ) : null}
        <Button
          title="Save"
          onPress={handleSubmit(onSave)}
          loading={completeSession.isPending}
          testID="session-save"
        />
        <Button
          title="Discard session"
          variant="ghost"
          onPress={onDiscard}
          loading={abandonSession.isPending}
          disabled={busy}
          testID="session-discard"
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: spacing.sm2,
  },
});
