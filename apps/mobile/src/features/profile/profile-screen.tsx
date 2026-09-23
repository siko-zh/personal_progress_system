import Constants from 'expo-constants';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorView, LoadingView } from '@/components/ui/states';
import { Screen } from '@/components/ui/screen';
import { ThemedText } from '@/components/themed-text';
import { useAuth } from '@/store/auth';
import { useProfile } from './use-profile';

function PreferenceRow({ label, value }: { label: string; value: string | null }) {
  return (
    <View style={styles.row}>
      <ThemedText variant="small" color="textSecondary">
        {label}
      </ThemedText>
      <ThemedText variant="body">{value ?? '—'}</ThemedText>
    </View>
  );
}

export function ProfileScreen() {
  const profile = useProfile();
  const signOut = useAuth((state) => state.signOut);
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  if (profile.isPending) {
    return (
      <Screen>
        <LoadingView text="Loading profile…" />
      </Screen>
    );
  }

  if (profile.isError) {
    return (
      <Screen>
        <ErrorView
          message={profile.error instanceof Error ? profile.error.message : 'Request failed'}
          onRetry={() => void profile.refetch()}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <ThemedText variant="title">{profile.data.displayName ?? 'Profile'}</ThemedText>

        <Card>
          <ThemedText variant="small" color="textSecondary">
            PLANNING PREFERENCES
          </ThemedText>
          <PreferenceRow label="Planning mode" value={profile.data.planningMode} />
          <PreferenceRow label="Feedback style" value={profile.data.preferredFeedbackStyle} />
        </Card>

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
    gap: 12,
    paddingBottom: 16,
  },
  row: {
    gap: 2,
    paddingVertical: 4,
  },
  version: {
    textAlign: 'center',
  },
});
