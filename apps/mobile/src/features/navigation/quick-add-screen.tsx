import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { Fragment } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { Screen } from '@/components/ui/screen';
import { ThemedText } from '@/components/themed-text';
import { useAiAssistantAvailable } from '@/features/ai/availability';
import { loggedMinutesDefault } from '@/features/profile/session-defaults';
import { useProfile } from '@/features/profile/use-profile';
import { cardSurface, tactileStyle } from '@/components/ui/tactile';
import { useTheme } from '@/hooks/use-theme';
import { hapticCommit } from '@/lib/haptics';
import { formatMinutes, t, useTranslation } from '@/lib/i18n';
import type { TrackColorKey } from '@/local-data/track-colors';
import { edgeShadow } from '@/theme/spacing';
import { trackColors } from '@/theme/track-color';

type QuickActionItem = {
  title: string;
  detail: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: TrackColorKey;
  onPress: () => void;
  testID: string;
};

function QuickGroup({ label, items }: { label: string; items: QuickActionItem[] }) {
  const theme = useTheme();

  return (
    <View style={styles.group}>
      <ThemedText variant="small" color="textSecondary" style={styles.groupLabel}>
        {label}
      </ThemedText>
      <View
        style={[
          styles.groupCard,
          cardSurface(theme),
        ]}>
        {items.map((item, index) => {
          const color = trackColors(theme.colors, item.color);
          return (
          <Fragment key={item.testID}>
            {index > 0 ? <View style={[styles.divider, { backgroundColor: theme.colors.separator }]} /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.title}
              accessibilityHint={item.detail}
              onPress={item.onPress}
              testID={item.testID}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <View
                style={[
                  styles.iconBox,
                  {
                    backgroundColor: color.fill,
                    borderRadius: theme.radius.md,
                    boxShadow: edgeShadow(color.edge, theme.edge.card),
                  },
                ]}
                testID={`${item.testID}-icon`}>
                <Ionicons name={item.icon} size={22} color={color.on} />
              </View>
              <View style={styles.rowCopy}>
                <ThemedText variant="body">{item.title}</ThemedText>
                <ThemedText variant="caption" color="textSecondary" numberOfLines={2}>
                  {item.detail}
                </ThemedText>
              </View>
              <Ionicons name="chevron-forward" size={16} color={theme.colors.textTertiary} />
            </Pressable>
          </Fragment>
          );
        })}
      </View>
    </View>
  );
}

export function QuickAddScreen() {
  "use no memo"; // Copy follows the current language.
  const aiAvailable = useAiAssistantAvailable();
  useTranslation();
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const router = useRouter();
  const profile = useProfile();
  const defaultFocusMinutes = loggedMinutesDefault(profile.data);

  const act = (action: () => void) => {
    void hapticCommit();
    action();
  };

  const recordItems: QuickActionItem[] = [
    {
      title: t('Log work'),
      detail: t('Done without a timer'),
      icon: 'create-outline',
      color: 'rose',
      onPress: () => act(() => router.push('/log' as Href)),
      testID: 'quick-log-work',
    },
    ...(aiAvailable
      ? [
          {
            title: t('Assistant'),
            detail: t('Ask in your own words: a habit, free time, a plan'),
            icon: 'sparkles-outline' as const,
            color: 'violet' as const,
            onPress: () => act(() => router.push('/assistant' as Href)),
            testID: 'quick-assistant',
          },
        ]
      : []),
  ];

  const addItems: QuickActionItem[] = [
    {
      title: t('A habit'),
      detail: t('Repeats, has a minimum'),
      icon: 'checkmark-circle-outline',
      color: 'teal',
      onPress: () => act(() => router.push('/habits/new' as Href)),
      testID: 'quick-add-habit',
    },
    {
      title: t('A task'),
      detail: t('One-off, can take a time slot'),
      icon: 'checkbox-outline',
      color: 'orange',
      onPress: () => act(() => router.push('/tasks/new' as Href)),
      testID: 'quick-add-task',
    },
    {
      title: t('A track'),
      detail: t('A new focus area with its own color'),
      icon: 'flag-outline',
      color: 'green',
      onPress: () => act(() => router.push('/goals/new' as Href)),
      testID: 'quick-add-track',
    },
  ];

  const planItems: QuickActionItem[] = [
    {
      title: t('A focus session'),
      detail: t('Pick a day and time'),
      icon: 'calendar-outline',
      color: 'amber',
      onPress: () => act(() => router.dismissTo('/calendar' as Href)),
      testID: 'quick-schedule-focus',
    },
    {
      title: t('Busy time'),
      detail: t('Classes, work, commute'),
      icon: 'remove-circle-outline',
      color: 'slate',
      onPress: () => act(() => router.push('/planner/commitment')),
      testID: 'quick-add-event',
    },
    {
      title: t('Week schedule'),
      detail: t('Free and busy hours by day'),
      icon: 'grid-outline',
      color: 'brown',
      onPress: () => act(() => router.push('/schedule')),
      testID: 'quick-ask-pps',
    },
  ];

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={[styles.grabber, { backgroundColor: theme.colors.separator }]} />
        <View style={styles.header}>
          <ThemedText variant="headline">{t('Quick add')}</ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Close')}
            hitSlop={6}
            onPress={() => router.back()}
            style={styles.closeBtn}
            testID="quick-add-close">
            <ThemedText variant="small" color="textSecondary" style={styles.semibold}>
              {t('Close')}
            </ThemedText>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Start focus')}
          accessibilityHint={t('Timer for {{0}} or Pomodoro', formatMinutes(defaultFocusMinutes))}
          onPress={() => act(() => router.push('/focus/new' as Href))}
          testID="quick-start-focus"
          style={({ pressed }) => [
            styles.focusHero,
            {
              backgroundColor: theme.colors.accentHeroSurface,
              borderRadius: theme.radius.lg,
            },
            tactileStyle({ pressed, edgeColor: theme.colors.accentHeroEdge, depth: theme.edge.control, reducedMotion }),
          ]}>
          <View
            style={[
              styles.focusIconBox,
              {
                backgroundColor: theme.colors.accentCta,
                borderRadius: theme.radius.md,
                boxShadow: edgeShadow(theme.colors.accentCtaEdge, theme.edge.card),
              },
            ]}>
            <Ionicons name="play" size={20} color={theme.colors.accentCtaText} />
          </View>
          <View style={styles.rowCopy}>
            <ThemedText variant="body" color="accentHeroText" style={styles.semibold}>
              {t('Start focus')}
            </ThemedText>
            <ThemedText variant="caption" color="accentHeroMuted" numberOfLines={1}>
              {t('Timer for {{0}} or Pomodoro', formatMinutes(defaultFocusMinutes))}
            </ThemedText>
          </View>
        </Pressable>

        <QuickGroup label={t('Record')} items={recordItems} />
        <QuickGroup label={t('Add')} items={addItems} />
        <QuickGroup label={t('Plan')} items={planItems} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingTop: 4, paddingBottom: 24 },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  closeBtn: { minHeight: 32, paddingHorizontal: 8, justifyContent: 'center' },
  semibold: { fontWeight: '600' },
  focusHero: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8, paddingHorizontal: 14 },
  focusIconBox: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  group: { gap: 6 },
  groupLabel: { fontWeight: '600' },
  groupCard: { paddingHorizontal: 14 },
  divider: { height: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 },
  iconBox: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  rowCopy: { flex: 1, gap: 1 },
  pressed: { opacity: 0.78 },
});
