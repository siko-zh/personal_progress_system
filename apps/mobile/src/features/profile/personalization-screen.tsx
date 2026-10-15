import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/design';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { SheetScreen } from '@/components/ui/sheet';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { enumLabel, errorMessage, t, useTranslation } from '@/lib/i18n';
import { useTheme } from '@/hooks/use-theme';
import { useLocaleStore } from '@/store/locale';
import { spacing } from '@/theme/spacing';
import type { LocalWorkspace } from '@/local-data/workspace';
import { personalizationDefaults, personalizationSchema, type PersonalizationForm } from './personalization';
import { TimezonePicker } from './timezone-picker';
import { usePersonalization, useUpdateWorkspace, useWorkspace } from './use-profile';

/** One line on what each answer means; the screen already says they do not change the app yet. */
const CHOICE_HINTS: Record<string, string> = {
  MANUAL: 'I prefer to arrange my time myself',
  ASSISTED: 'Suggestions on when to work would help me',
  SUPPORTIVE: 'An encouraging tone',
  DIRECT: 'Short and to the point',
  NEUTRAL: 'Just the facts',
};

const ONBOARDING_STEPS = 2;

function StepIndicator({ step }: { step: number }) {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const theme = useTheme();
  return (
    <View style={styles.steps} testID="personalization-step">
      <View style={styles.stepBars}>
        {Array.from({ length: ONBOARDING_STEPS }, (_, index) => (
          <View
            key={index}
            style={[
              styles.stepBar,
              { backgroundColor: index <= step ? theme.colors.accentPrimary : theme.colors.progressTrack },
            ]}
          />
        ))}
      </View>
      <ThemedText variant="caption" color="textSecondary">
        {t('Step {{0}} of {{1}}', step + 1, ONBOARDING_STEPS)}
      </ThemedText>
    </View>
  );
}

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
  const field = (name: 'displayName' | 'goalTitle' | 'defaultSessionMinutes' | 'minimumSessionMinutes', label: string, numeric = false, hint?: string) => (
    <Controller key={name} control={control} name={name} render={({ field: { value, onChange, ref } }) =>
      <TextField ref={ref} value={value} onChangeText={onChange} label={t(label)} editable={!busy} hint={hint ? t(hint) : undefined}
        error={errors[name]?.message} keyboardType={numeric ? 'number-pad' : undefined} testID={`personalization-${name}`} />
    } />
  );

  return <SheetScreen
    testID="personalization-scroll"
    eyebrow={initial ? t('Your personal system') : t('Personalization')}
    title={initial && step === 0 ? t('What matters to you now?') : t('What works for you?')}
    description={t('Every answer is optional. You can change it later in your profile.')}
    footer={<>
      <Button title={t(step === 0 ? 'Continue' : initial ? 'Start my system' : 'Save preferences')} loading={busy} fullWidth testID="personalization-submit" onPress={handleSubmit((values) => step === 0 ? setStep(1) : finish(values))} />
      {initial ? <Button title={t('Skip questions')} variant="ghost" disabled={busy} fullWidth testID="personalization-skip" onPress={() => finish(undefined, true)} /> : <Button title={t('Cancel')} variant="ghost" disabled={busy} fullWidth onPress={() => router.back()} />}
      {initial && step === 1 ? <Button title={t('Back')} variant="ghost" disabled={busy} fullWidth onPress={() => setStep(0)} /> : null}
    </>}>
    {initial ? <StepIndicator step={step} /> : null}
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
      <View style={styles.chips}>
        {(['', 'MANUAL', 'ASSISTED'] as const).map((value) => <Chip key={value} label={value ? enumLabel(value) : t('Not set yet')} selected={planningMode === value} tone={planningMode === value ? 'accent' : 'neutral'} disabled={busy} onPress={() => setValue('planningMode', value)} testID={`personalization-planning-${value || 'unset'}`} />)}
      </View>
      {planningMode ? <ThemedText variant="caption" color="textTertiary">{t(CHOICE_HINTS[planningMode])}</ThemedText> : null}
      <ThemedText variant="small" color="textSecondary">{t('Feedback style')}</ThemedText>
      <View style={styles.chips}>
        {(['', 'SUPPORTIVE', 'DIRECT', 'NEUTRAL'] as const).map((value) => <Chip key={value} label={value ? enumLabel(value) : t('Not set yet')} selected={feedbackStyle === value} tone={feedbackStyle === value ? 'accent' : 'neutral'} disabled={busy} onPress={() => setValue('preferredFeedbackStyle', value)} testID={`personalization-feedback-${value || 'unset'}`} />)}
      </View>
      {feedbackStyle ? <ThemedText variant="caption" color="textTertiary">{t(CHOICE_HINTS[feedbackStyle])}</ThemedText> : null}
      <ThemedText variant="small" color="textTertiary">{t('Planning mode and feedback style are saved for future suggestions and do not change the app yet.')}</ThemedText>
      <Controller control={control} name="timezone" render={({ field: { value, onChange } }) =>
        <TimezonePicker value={value} onChange={onChange} error={errors.timezone?.message} disabled={busy} />
      } />
      {!initial ? <Button title={t('Edit tracks')} variant="ghost" onPress={() => router.push('/goals')} disabled={busy} /> : null}
    </>}
    <ThemedText variant="small" color="textSecondary">{t('Your answers stay on this device. No connection is needed.')}</ThemedText>
    {save.error || updateWorkspace.error ? <ThemedText color="statusError" accessibilityRole="alert">{errorMessage((save.error ?? updateWorkspace.error)! )}</ThemedText> : null}
  </SheetScreen>;
}

const styles = StyleSheet.create({
  steps: { gap: 6 },
  stepBars: { flexDirection: 'row', gap: 6 },
  stepBar: { flex: 1, height: 4, borderRadius: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  languages: { flexDirection: 'row', gap: spacing.sm },
});
