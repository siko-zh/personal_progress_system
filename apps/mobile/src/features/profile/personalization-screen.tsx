import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';

import { OptionRow } from '@/components/option-row';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { enumLabel, errorMessage, t, useTranslation } from '@/lib/i18n';
import { useLocaleStore } from '@/store/locale';
import { spacing } from '@/theme/spacing';
import type { LocalWorkspace } from '@/local-data/workspace';
import { personalizationDefaults, personalizationSchema, type PersonalizationForm } from './personalization';
import { usePersonalization, useUpdateWorkspace, useWorkspace } from './use-profile';

export function PersonalizationScreen({ initial = false }: { initial?: boolean }) {
  const workspace = useWorkspace();
  const translate = useTranslation();
  if (workspace.isPending) return <Screen><LoadingView /></Screen>;
  if (workspace.error || !workspace.data) return <Screen><ErrorView message={translate('Could not open local data. Your data has not been reset.')} onRetry={() => void workspace.refetch()} /></Screen>;
  return <PersonalizationFormView workspace={workspace.data} initial={initial} />;
}

function PersonalizationFormView({ workspace, initial }: { workspace: LocalWorkspace; initial: boolean }) {
  'use no memo';
  useTranslation();
  const router = useRouter();
  const locale = useLocaleStore((state) => state.locale);
  const updateWorkspace = useUpdateWorkspace();
  const save = usePersonalization();
  const [step, setStep] = useState(initial ? 0 : 1);
  const { control, handleSubmit, setValue, formState: { errors } } = useForm<PersonalizationForm>({
    resolver: zodResolver(personalizationSchema), defaultValues: personalizationDefaults(workspace),
  });
  const planningMode = useWatch({ control, name: 'planningMode' });
  const feedbackStyle = useWatch({ control, name: 'preferredFeedbackStyle' });
  const busy = save.isPending || updateWorkspace.isPending;
  const finish = (values?: PersonalizationForm, skip = false) => {
    save.mutate({ values, complete: initial, skip }, { onSuccess: () => { if (!initial) router.back(); } });
  };
  const field = (name: 'displayName' | 'goalTitle' | 'defaultSessionMinutes' | 'minimumSessionMinutes' | 'timezone', label: string, numeric = false, hint?: string) => (
    <Controller key={name} control={control} name={name} render={({ field: { value, onChange } }) =>
      <TextField value={value} onChangeText={onChange} label={t(label)} editable={!busy} hint={hint ? t(hint) : undefined}
        error={errors[name]?.message} keyboardType={numeric ? 'number-pad' : undefined} testID={`personalization-${name}`} />
    } />
  );

  return <Screen><ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.content} testID="personalization-scroll">
    <ThemedText variant="section" color="accentPrimary">{initial ? t('Your personal system') : t('Personalization')}</ThemedText>
    <ThemedText variant="title">{initial && step === 0 ? t('What matters to you now?') : t('What works for you?')}</ThemedText>
    <ThemedText color="textSecondary">{t('Every answer is optional. You can change it later in your profile.')}</ThemedText>
    <View style={styles.languages}>
      <Button title="Русский" variant={locale === 'ru' ? 'secondary' : 'ghost'} disabled={busy} onPress={() => updateWorkspace.mutate({ locale: 'ru' })} testID="personalization-language-ru" />
      <Button title="English" variant={locale === 'en' ? 'secondary' : 'ghost'} disabled={busy} onPress={() => updateWorkspace.mutate({ locale: 'en' })} testID="personalization-language-en" />
    </View>
    {step === 0 ? <>
      {field('displayName', 'What should we call you? (optional)')}
      {field('goalTitle', 'One direction you want to build (optional)', false, 'It becomes your first track. You can rename or archive it later.')}
    </> : <>
      {!initial ? field('displayName', 'What should we call you? (optional)') : null}
      {field('defaultSessionMinutes', 'Usual session, minutes (optional)', true)}
      {field('minimumSessionMinutes', 'Small minimum, minutes (optional)', true)}
      <ThemedText variant="small" color="textSecondary">{t('Planning mode')}</ThemedText>
      {(['', 'MANUAL', 'ASSISTED'] as const).map((value) => <OptionRow key={value} title={value ? enumLabel(value) : t('Not set yet')} selected={planningMode === value} onSelect={() => { if (!busy) setValue('planningMode', value); }} testID={`personalization-planning-${value || 'unset'}`} />)}
      <ThemedText variant="small" color="textSecondary">{t('Feedback style')}</ThemedText>
      {(['', 'SUPPORTIVE', 'DIRECT', 'NEUTRAL'] as const).map((value) => <OptionRow key={value} title={value ? enumLabel(value) : t('Not set yet')} selected={feedbackStyle === value} onSelect={() => { if (!busy) setValue('preferredFeedbackStyle', value); }} testID={`personalization-feedback-${value || 'unset'}`} />)}
      <ThemedText variant="small" color="textTertiary">{t('Planning mode and feedback style are saved for future suggestions and do not change the app yet.')}</ThemedText>
      {field('timezone', 'Timezone')}
      {!initial ? <Button title={t('Edit tracks')} variant="ghost" onPress={() => router.push('/goals')} disabled={busy} /> : null}
    </>}
    <ThemedText variant="small" color="textSecondary">{t('Your answers stay on this device. No connection is needed.')}</ThemedText>
    {save.error || updateWorkspace.error ? <ThemedText color="statusError" accessibilityRole="alert">{errorMessage((save.error ?? updateWorkspace.error)! )}</ThemedText> : null}
    <Button title={t(step === 0 ? 'Continue' : initial ? 'Start my system' : 'Save preferences')} loading={busy} testID="personalization-submit" onPress={handleSubmit((values) => step === 0 ? setStep(1) : finish(values))} />
    {initial ? <Button title={t('Skip questions')} variant="ghost" disabled={busy} testID="personalization-skip" onPress={() => finish(undefined, true)} /> : <Button title={t('Cancel')} variant="ghost" disabled={busy} onPress={() => router.back()} />}
    {initial && step === 1 ? <Button title={t('Back')} variant="ghost" disabled={busy} onPress={() => setStep(0)} /> : null}
  </ScrollView></Screen>;
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingVertical: spacing.lg, paddingBottom: spacing.xxl },
  languages: { flexDirection: 'row', gap: spacing.sm },
});
