import { Stack } from 'expo-router';

const AUTH_STACK_OPTIONS = { headerShown: false } as const;

export default function AuthLayout() {
  return <Stack screenOptions={AUTH_STACK_OPTIONS} />;
}
