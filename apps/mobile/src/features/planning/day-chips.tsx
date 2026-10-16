import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/design/chip';
import { ThemedText } from '@/components/themed-text';
import { isoWeekdayShort } from '@/lib/date';
import { useLocaleStore } from '@/store/locale';
import { getPlanningCopy } from './copy';

const WEEK = [1, 2, 3, 4, 5, 6, 7];
const WEEKDAYS = [1, 2, 3, 4, 5];
const WEEKEND = [6, 7];
const same = (left: number[], right: number[]) => left.length === right.length && left.every((day, index) => day === right[index]);

/** ISO weekdays as chips; `single` picks exactly one day (editing one rule). */
export function DayChips({
  days,
  onChange,
  single = false,
  error,
  testID,
}: {
  days: number[];
  onChange: (days: number[]) => void;
  single?: boolean;
  error?: string | null;
  testID: string;
}) {
  "use no memo"; // Weekday names follow the current language; do not cache them.
  const copy = getPlanningCopy(useLocaleStore((state) => state.locale));
  const toggle = (day: number) =>
    onChange(single ? [day] : days.includes(day) ? days.filter((item) => item !== day) : [...days, day].sort());

  return (
    <View style={styles.group}>
      <ThemedText variant="small" color="textSecondary">{copy.days}</ThemedText>
      <View style={styles.chips} accessibilityRole={single ? 'radiogroup' : undefined}>
        {WEEK.map((day) => (
          <Chip key={day} label={isoWeekdayShort(day)} tone={days.includes(day) ? 'accent' : 'neutral'} selected={days.includes(day)} onPress={() => toggle(day)} testID={`${testID}-${day}`} />
        ))}
        {single ? null : (
          <>
            <Chip label={copy.weekdays} selected={same(days, WEEKDAYS)} onPress={() => onChange(WEEKDAYS)} testID={`${testID}-weekdays`} />
            <Chip label={copy.weekend} selected={same(days, WEEKEND)} onPress={() => onChange(WEEKEND)} testID={`${testID}-weekend`} />
          </>
        )}
      </View>
      {error ? <ThemedText variant="small" color="statusError">{error}</ThemedText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
