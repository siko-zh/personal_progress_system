import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { t, useTranslation } from '@/lib/i18n';

/** "‹ Назад" at the top of screens without a tab of their own; with no history it goes to Today. */
export function BackButton({ testID = 'back' }: { testID?: string }) {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const router = useRouter();
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('Back')}
      hitSlop={8}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      testID={testID}>
      <Ionicons name="chevron-back" size={20} color={theme.colors.accentPrimary} />
      <ThemedText variant="body" color="accentPrimary">{t('Back')}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 44, gap: 2 },
  pressed: { opacity: 0.6 },
});
