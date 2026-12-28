import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useTheme } from '@/hooks/use-theme';
import { hapticSuccess } from '@/lib/haptics';
import { t, useTranslation } from '@/lib/i18n';
import { useAnimatedRailStyle } from './motion';
import { ParticleBurst } from './particle-burst';

export type DayBarProps = {
  done: number;
  total: number;
  /** Nothing planned for today was missed or skipped and all of it is done. */
  complete: boolean;
  /** The day the counts belong to; the salute plays once per day. */
  date: string;
  /** A salute earned while the screen was covered waits until it is visible. */
  focused?: boolean;
  testID?: string;
};

/** How much of the day's plan is done; golden when complete, with a salute for the work that completed it. */
export function DayBar({ done, total, complete, date, focused = true, testID = 'day-bar' }: DayBarProps) {
  "use no memo"; // The label follows the current locale.
  useTranslation();
  const theme = useTheme();
  const fill = useAnimatedRailStyle(total > 0 ? Math.min(1, done / total) : 0);
  const [salute, setSalute] = useState(0);
  // What the user last saw: only more done work than that earns a salute, not a shrunk plan.
  const seen = useRef<{ date: string; done: number } | null>(null);
  const celebrated = useRef<string | null>(null);

  useEffect(() => {
    const before = seen.current;
    if (before && !focused) return;
    seen.current = { date, done };
    if (!complete || before?.date !== date || done <= before.done || celebrated.current === date) return;
    celebrated.current = date;
    setSalute((key) => key + 1);
    void hapticSuccess();
  }, [date, done, complete, focused]);

  if (total <= 0) return null;
  return (
    <View>
      <View
        testID={testID}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={t('Plan for today')}
        accessibilityValue={{ min: 0, max: total, now: Math.min(done, total) }}
        style={[styles.track, { backgroundColor: theme.colors.progressTrack }]}>
        <Animated.View
          testID={`${testID}-fill`}
          style={[
            styles.fill,
            fill,
            {
              backgroundColor: complete ? theme.colors.accentCta : theme.colors.successFill,
              borderBottomColor: complete ? theme.colors.accentCtaEdge : theme.colors.successEdge,
            },
          ]}
        />
      </View>
      <ParticleBurst
        playKey={salute}
        colors={[theme.colors.accentCta, theme.colors.successFill, theme.colors.accentPrimary, theme.colors.accentCtaEdge]}
        count={24}
        radius={110}
        testID={`${testID}-salute`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 16, borderRadius: 8, overflow: 'hidden' },
  fill: { height: 16, borderRadius: 8, borderBottomWidth: 4 },
});
