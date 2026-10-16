import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
// The gesture-aware ScrollView stops scrolling while a block is being dragged.
import { ScrollView } from 'react-native-gesture-handler';

import { Screen } from '@/components/ui/screen';
import { ThemedText } from '@/components/themed-text';
import { useStartSession } from '@/features/today/use-today';
import { hapticCommit } from '@/lib/haptics';
import { t, useTranslation } from '@/lib/i18n';
import { PlanningView } from './planning-view';

export function CalendarScreen() {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const router = useRouter();
  const startSession = useStartSession();

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <ThemedText variant="section" color="accentPrimary">
            {t('Calendar')}
          </ThemedText>
          <ThemedText variant="feature">{t('Make time visible')}</ThemedText>
          <ThemedText variant="small" color="textSecondary">
            {t('Fixed commitments, flexible work and free windows stay in one plan.')}
          </ThemedText>
        </View>
        <PlanningView
          onStart={(target) => {
            void hapticCommit();
            startSession.mutate(target, { onSuccess: () => router.push('/session') });
          }}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 24,
    paddingBottom: 40,
  },
  header: {
    gap: 4,
  },
});
