import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { ThemedText } from '@/components/themed-text';
import { loginSchema, type LoginForm } from '@/features/auth/validation';
import { useAuth } from '@/store/auth';

export default function LoginScreen() {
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
      setServerError(error instanceof Error ? error.message : 'Login failed');
    }
  };

  return (
    <Screen>
      <View style={styles.container}>
        <ThemedText variant="display">Welcome back</ThemedText>
        <ThemedText variant="body" color="textSecondary">
          Sign in to see your progress.
        </ThemedText>
        <Controller
          control={control}
          name="email"
          render={({ field: { value, onChange } }) => (
            <TextField
              label="Email"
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
              label="Password"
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
        <Button title="Sign in" onPress={handleSubmit(onSubmit)} loading={isSubmitting} testID="login-submit" />
        <Link href="/register" asChild>
          <ThemedText variant="small" color="accentPrimary" style={styles.link}>
            No account yet? Create one
          </ThemedText>
        </Link>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    gap: 12,
  },
  link: {
    textAlign: 'center',
    marginTop: 8,
  },
});
