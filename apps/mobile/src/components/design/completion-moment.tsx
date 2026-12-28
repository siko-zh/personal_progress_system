import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, ReduceMotion, ZoomIn } from 'react-native-reanimated';

import { CountUp } from './count-up';
import { ParticleBurst } from './particle-burst';
import { ProgressRail } from './progress-rail';
import { ThemedText } from '@/components/themed-text';
import { cardSurface } from '@/components/ui/tactile';
import { useTheme } from '@/hooks/use-theme';
import { isoWeekdayShort } from '@/lib/date';
import { t, useTranslation } from '@/lib/i18n';
import { TRACK_COLOR_KEYS } from '@/local-data/track-colors';
import { edgeShadow } from '@/theme/spacing';
import { trackColors } from '@/theme/track-color';

export type CompletionWeek = {
  workMinutes: number;
  sessions: number;
  activeDays: number;
  /** Monday–Sunday. */
  activeDayFlags: boolean[];
};

export type CompletionMomentProps = {
  durationLabel: string;
  /** Saved minutes; with `formatDuration` the numbers count up. */
  durationMinutes?: number | null;
  formatDuration?: (minutes: number) => string;
  week?: CompletionWeek;
  targetTitle: string;
  goalTitle?: string | null;
  resultNote?: string | null;
  contributionLines?: string[];
  goalRatio?: number | null;
  /** Actions, pinned under the scrolling content. */
  children?: ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

const enter = (step: number) =>
  FadeInDown.delay(step * 130).springify().reduceMotion(ReduceMotion.System);

/** The finished session lands: medal, one salute, then what it added to the week. */
export function CompletionMoment({
  durationLabel,
  durationMinutes,
  formatDuration,
  week,
  targetTitle,
  goalTitle,
  resultNote,
  contributionLines = [],
  goalRatio,
  children,
  testID,
  style,
}: CompletionMomentProps) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const salute = [
    ...TRACK_COLOR_KEYS.map((key) => trackColors(theme.colors, key).fill),
    theme.colors.accentCta,
  ];
  const counted = durationMinutes != null && formatDuration != null;
  const stats =
    week && counted
      ? [
          { key: 'week-minutes', label: t('Focused this week'), value: week.workMinutes, format: formatDuration },
          { key: 'week-sessions', label: t('Sessions this week'), value: week.sessions, format: String },
        ]
      : null;

  return (
    <View testID={testID} style={[styles.field, style]}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Animated.View
          entering={enter(0)}
          style={[
            styles.hero,
            {
              backgroundColor: theme.colors.accentHeroSurface,
              borderRadius: theme.radius.lg,
              boxShadow: edgeShadow(theme.colors.accentHeroEdge, theme.edge.control),
            },
          ]}>
            <Animated.View
              entering={ZoomIn.delay(130).springify().damping(9).reduceMotion(ReduceMotion.System)}
              style={[
                styles.medal,
                {
                  backgroundColor: theme.colors.accentCta,
                  borderBottomColor: theme.colors.accentCtaEdge,
                },
              ]}>
              <Ionicons name="checkmark" size={60} color={theme.colors.accentCtaText} />
            </Animated.View>
          <ThemedText variant="label" color="accentHeroMuted">{t("Session complete")}</ThemedText>
          <ThemedText variant="title" color="accentHeroText" numberOfLines={2} style={styles.centerText}>
            {targetTitle}
          </ThemedText>
          {counted ? (
            <CountUp
              value={durationMinutes}
              format={formatDuration}
              variant="score"
              color="accentHeroText"
              style={styles.duration}
              testID={testID ? `${testID}-duration` : undefined}
            />
          ) : (
            <ThemedText
              variant="score"
              color="accentHeroText"
              style={styles.duration}
              testID={testID ? `${testID}-duration` : undefined}>
              {durationLabel}
            </ThemedText>
          )}
          <View style={styles.path}>
            <ThemedText variant="caption" color="accentHeroMuted">{t("Track")}</ThemedText>
            {goalTitle ? (
              <ThemedText variant="headline" color="accentHeroText" numberOfLines={2} style={styles.centerText}>
                {goalTitle}
              </ThemedText>
            ) : (
              <ThemedText variant="small" color="accentHeroMuted" style={styles.centerText}>
                {t("This effort is now part of your history.")}
              </ThemedText>
            )}
            {goalRatio != null ? (
              <ProgressRail
                ratio={goalRatio}
                fillColor={theme.colors.accentCta}
                trackColor={theme.colors.accentHeroEdge}
                height={10}
                testID={testID ? `${testID}-goal-rail` : undefined}
              />
            ) : null}
            {contributionLines.map((line) => (
              <ThemedText key={line} variant="body" color="accentHeroText" style={styles.centerText}>
                {line}
              </ThemedText>
            ))}
          </View>
          {resultNote ? (
            <View style={[styles.result, { borderTopColor: theme.colors.accentHeroEdge }]}>
              <ThemedText variant="caption" color="accentHeroMuted">{t("Result recorded")}</ThemedText>
              <ThemedText variant="body" color="accentHeroText" style={styles.centerText}>
                {resultNote}
              </ThemedText>
            </View>
          ) : null}
        </Animated.View>

        {week && stats ? (
          <>
            <Animated.View
              entering={enter(1)}
              style={styles.stats}
              testID={testID ? `${testID}-week` : undefined}>
              {stats.map((stat) => (
                <View key={stat.key} style={[styles.stat, cardSurface(theme)]}>
                  <CountUp
                    value={stat.value}
                    format={stat.format}
                    variant="headline"
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={styles.centerText}
                    testID={testID ? `${testID}-${stat.key}` : undefined}
                  />
                  <ThemedText variant="caption" color="textSecondary" style={styles.centerText}>
                    {stat.label}
                  </ThemedText>
                </View>
              ))}
            </Animated.View>
            <Animated.View
              entering={enter(2)}
              accessible
              accessibilityLabel={t('{{0}} of 7 active days', week.activeDays)}
              style={styles.days}
              testID={testID ? `${testID}-days` : undefined}>
              {week.activeDayFlags.map((active, index) => (
                <Animated.View
                  key={index}
                  entering={
                    active
                      ? ZoomIn.delay(400 + index * 90).springify().reduceMotion(ReduceMotion.System)
                      : undefined
                  }
                  testID={testID ? `${testID}-day-${index + 1}${active ? '-active' : ''}` : undefined}
                  style={[
                    styles.day,
                    { backgroundColor: active ? theme.colors.accentCta : theme.colors.backgroundSecondary },
                  ]}>
                  <ThemedText variant="micro" color={active ? 'accentCtaText' : 'textSecondary'}>
                    {isoWeekdayShort(index + 1)}
                  </ThemedText>
                </Animated.View>
              ))}
            </Animated.View>
          </>
        ) : null}
      </ScrollView>

      {children ? <View style={styles.actions}>{children}</View> : null}

      {/* Outside the ScrollView so nothing clips it; centred on the upper third. */}
      <View style={styles.burst}>
        <ParticleBurst playKey={1} colors={salute} count={28} radius={180} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flex: 1, gap: 12 },
  scroll: { flexGrow: 1, flexShrink: 1 },
  content: { flexGrow: 1, justifyContent: 'center', gap: 16, paddingBottom: 8 },
  hero: { alignItems: 'center', gap: 8, padding: 24 },
  medal: {
    width: 108,
    height: 108,
    borderRadius: 54,
    borderBottomWidth: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  burst: { position: 'absolute', top: 0, right: 0, left: 0, height: '66%', pointerEvents: 'none' },
  centerText: { textAlign: 'center' },
  duration: { fontSize: 44, lineHeight: 50, textAlign: 'center' },
  path: { alignSelf: 'stretch', alignItems: 'center', gap: 6 },
  result: { alignSelf: 'stretch', alignItems: 'center', gap: 4, paddingTop: 12, borderTopWidth: 2 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 10, paddingHorizontal: 6 },
  days: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  day: { flex: 1, maxWidth: 40, aspectRatio: 1, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  actions: { alignSelf: 'stretch', paddingTop: 4 },
});
