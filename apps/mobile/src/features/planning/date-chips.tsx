import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/design/chip';
import { ThemedText } from '@/components/themed-text';
import { currentLocaleTag } from '@/lib/i18n';
import { addDays } from '@/local-data/time';
import { useLocaleStore } from '@/store/locale';
import { getPlanningCopy } from './copy';

/** `count` days from `from` as chips: «Вчера», «Сегодня», «Завтра», «сб, 18»… (relative to `today`). */
export function DateChips({
  from,
  count = 7,
  today = from,
  value,
  onChange,
  testID,
}: {
  from: string;
  count?: number;
  today?: string;
  value: string;
  onChange: (date: string) => void;
  testID: string;
}) {
  "use no memo"; // Day names follow the current language; do not cache them.
  const copy = getPlanningCopy(useLocaleStore((state) => state.locale));
  const dates = Array.from({ length: count }, (_, offset) => addDays(from, offset));
  const label = (date: string) =>
    date === today ? copy.today : date === addDays(today, 1) ? copy.tomorrow : date === addDays(today, -1) ? copy.yesterday
      : new Date(`${date}T00:00:00Z`).toLocaleDateString(currentLocaleTag(), { weekday: 'short', day: 'numeric', timeZone: 'UTC' });

  return (
    <View style={styles.group}>
      <ThemedText variant="small" color="textSecondary">{copy.date}</ThemedText>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {dates.map((date) => (
          <Chip
            key={date}
            label={label(date)}
            tone={value === date ? 'accent' : 'neutral'}
            selected={value === date}
            onPress={() => onChange(date)}
            testID={`${testID}-${date}`}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
