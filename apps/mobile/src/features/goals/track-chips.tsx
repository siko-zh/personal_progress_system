import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/design/chip';
import { ThemedText } from '@/components/themed-text';
import { t, useTranslation } from '@/lib/i18n';
import { useGoals } from './use-goals';

/** Active tracks as chips plus «Без трека»; nothing is shown while there are no tracks. */
export function TrackChips({
  value,
  onChange,
  testID,
}: {
  value: string | null;
  onChange: (goalId: string | null) => void;
  testID: string;
}) {
  "use no memo"; // Copy follows the current locale.
  useTranslation();
  const tracks = (useGoals().data ?? []).filter((goal) => goal.status === 'ACTIVE');
  if (tracks.length === 0) return null;

  return (
    <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={t('Track')}>
      <ThemedText variant="small" color="textSecondary">{t('Track')}</ThemedText>
      <View style={styles.chips}>
        {tracks.map((track) => (
          <Chip
            key={track.id}
            label={track.title}
            tone={value === track.id ? 'accent' : 'neutral'}
            selected={value === track.id}
            onPress={() => onChange(track.id)}
            testID={`${testID}-${track.id}`}
          />
        ))}
        <Chip
          label={t('No track')}
          tone={value === null ? 'accent' : 'neutral'}
          selected={value === null}
          onPress={() => onChange(null)}
          testID={`${testID}-none`}
        />
      </View>
    </View>
  );
}

/**
 * The track of a new habit or task: the one picked, else the one it was
 * opened from, else the only active track.
 */
export function useTrackChoice(openedFrom: string | undefined) {
  const goals = useGoals();
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  const active = (goals.data ?? []).filter((goal) => goal.status === 'ACTIVE');
  const fallback = openedFrom || (active.length === 1 ? active[0].id : null);
  return [picked === undefined ? fallback : picked, setPicked] as const;
}

const styles = StyleSheet.create({
  group: { gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
