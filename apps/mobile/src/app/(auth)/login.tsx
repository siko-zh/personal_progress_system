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
import { loginSchema, type LoginForm } from '@/features/auth/validation';
import { useAuth } from '@/store/auth';

export default function LoginScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const signIn = useAuth((state) => state.signIn);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  const onSubmit = async (values: LoginForm) => {
    setServerError(null);
    try {
      await signIn(values.email, values.password);
    } catch (error) {
      setServerError(error instanceof Error ? errorMessage(error) : t("Login failed"));
    }
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled">
        <LanguageSwitch />
        <ThemedText variant="display">{t("Welcome back")}</ThemedText>
        <ThemedText variant="body" color="textSecondary">{t("Sign in to see your progress.")}</ThemedText>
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
              testID="login-email"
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
              placeholder="••••••••"
              secureTextEntry
              error={errors.password?.message}
              testID="login-password"
            />
          )}
        />
        {serverError ? (
          <ThemedText variant="small" color="statusError">
            {serverError}
          </ThemedText>
        ) : null}
        <Button title={t("Sign in")} onPress={handleSubmit(onSubmit)} loading={isSubmitting} testID="login-submit" />
        <Link href="/register" asChild>
          <ThemedText variant="small" color="accentPrimary" style={styles.link}>{t("No account yet? Create one")}</ThemedText>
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
