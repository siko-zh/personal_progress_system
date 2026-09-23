import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { ErrorView } from '@/components/ui/states';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { OptionRow } from '@/components/option-row';
import { Screen } from '@/components/ui/screen';
import { SectionLabel } from '@/components/section-label';
import { ThemedText } from '@/components/themed-text';
import { hapticSelection } from '@/lib/haptics';
import { spacing } from '@/theme/spacing';
import { useGoals } from '@/features/goals/use-goals';
import { useAllHabits } from '@/features/tracking/use-tracking';
import { useAuth } from '@/store/auth';
import { useThemeStore } from '@/store/theme';
import type { ThemeMode } from '@/lib/theme-storage';
import { useProfile } from './use-profile';

const THEME_OPTIONS: { mode: ThemeMode; title: string; meta: string }[] = [
  { mode: 'system', title: 'System', meta: 'Follow the device theme' },
  { mode: 'light', title: 'Light', meta: 'Soft neutral surfaces' },
  { mode: 'dark', title: 'Dark', meta: 'Layered deep graphite' },
];

function SystemRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.systemRow}>
      <ThemedText variant="body">{label}</ThemedText>
      <ThemedText variant="body" color="textSecondary">
        {value}
      </ThemedText>
    </View>
  );
}

export function ProfileScreen() {
  const profile = useProfile();
  const goals = useGoals();
  const habits = useAllHabits();
  const router = useRouter();
  const signOut = useAuth((state) => state.signOut);
  const themeMode = useThemeStore((state) => state.mode);
  const setThemeMode = useThemeStore((state) => state.setMode);
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  if (profile.isPending || goals.isPending || habits.isPending) {
    return (
      <Screen>
        <LoadingSkeleton />
      </Screen>
    );
  }

  const error = profile.error ?? goals.error ?? habits.error;
  if (error) {
    return (
      <Screen>
        <ErrorView
          message={error instanceof Error ? error.message : 'Request failed'}
          onRetry={() => {
            void profile.refetch();
            void goals.refetch();
            void habits.refetch();
          }}
        />
      </Screen>
    );
  }

  if (!profile.data) {
    return (
      <Screen>
        <LoadingSkeleton />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <SectionLabel>Profile</SectionLabel>
        <ThemedText variant="title">{profile.data.displayName ?? 'My system'}</ThemedText>

        <View style={styles.group}>
          <SectionLabel>My system</SectionLabel>
          <SystemRow label="Goals" value={(goals.data ?? []).length.toString()} />
          <SystemRow label="Habits" value={(habits.data ?? []).length.toString()} />
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/ai-availability')}
            style={styles.systemRow}
            testID="open-availability">
            <ThemedText variant="body">Availability</ThemedText>
            <ThemedText variant="small" color="textSecondary">
              Describe your free time
            </ThemedText>
          </Pressable>
        </View>

        <View style={styles.group}>
          <SectionLabel>Planning</SectionLabel>
          <SystemRow label="Planning mode" value={profile.data.planningMode ?? '—'} />
          <SystemRow label="Feedback style" value={profile.data.preferredFeedbackStyle ?? '—'} />
        </View>

        <View style={styles.group}>
          <SectionLabel>Appearance</SectionLabel>
          {THEME_OPTIONS.map((option) => (
            <OptionRow
              key={option.mode}
              title={option.title}
              meta={option.meta}
              selected={themeMode === option.mode}
              onSelect={() => {
                void hapticSelection();
                void setThemeMode(option.mode);
              }}
              testID={`theme-${option.mode}`}
            />
          ))}
        </View>

        <Button title="Sign out" variant="secondary" onPress={() => void signOut()} testID="sign-out" />

        <ThemedText variant="caption" color="textSecondary" style={styles.version}>
          Personal Progress System v{appVersion}
        </ThemedText>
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
  systemRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  version: {
    textAlign: 'center',
  },
});
