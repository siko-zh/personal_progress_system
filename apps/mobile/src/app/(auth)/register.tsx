import { t, useTranslation, errorMessage } from '@/lib/i18n';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, StyleSheet } from 'react-native';

import { Button } from '@/components/ui/button';
import { LanguageSwitch } from '@/components/language-switch';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { registerSchema, type RegisterForm } from '@/features/auth/validation';
import { useAuth } from '@/store/auth';

function deviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC';
  } catch {
    return 'UTC';
  }
}

export default function RegisterScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const signUp = useAuth((state) => state.signUp);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema), defaultValues: { email: '', password: '' } });

  const onSubmit = async (values: RegisterForm) => {
    setServerError(null);
    try {
      await signUp(values.email, values.password, deviceTimezone());
    } catch (error) {
      setServerError(error instanceof Error ? errorMessage(error) : t("Registration failed"));
    }
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled">
        <LanguageSwitch />
        <ThemedText variant="display">{t("Create account")}</ThemedText>
        <ThemedText variant="body" color="textSecondary">{t("One account for all your progress.")}</ThemedText>
        <Controller
          control={control}
          name="email"
          render={({ field: { value, onChange } }) => (
            <TextField
              label={t("Email")}
              value={value}
              onChangeText={onChange}
              placeholder="you@example.com"
              error={errors.email?.message}
              testID="register-email"
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          render={({ field: { value, onChange } }) => (
            <TextField
              label={t("Password")}
              value={value}
              onChangeText={onChange}
              placeholder={t("At least 8 characters")}
              secureTextEntry
              error={errors.password?.message}
              testID="register-password"
            />
          )}
        />
        {serverError ? (
          <ThemedText variant="small" color="statusError">
            {serverError}
          </ThemedText>
        ) : null}
        <Button
          title={t("Create account")}
          onPress={handleSubmit(onSubmit)}
          loading={isSubmitting}
          testID="register-submit"
        />
        <Link href="/login" asChild>
          <ThemedText variant="small" color="accentPrimary" style={styles.link}>{t("Already have an account? Sign in")}</ThemedText>
        </Link>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: 12,
  },
  link: {
    textAlign: 'center',
    marginTop: 8,
    minHeight: 48,
    paddingVertical: 14,
  },
});
