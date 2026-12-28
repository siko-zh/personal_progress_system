import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { TRACK_COLOR_KEYS } from '@/local-data/track-colors';
import type { ThemeColors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import {
  AIProposalCard,
  Chip,
  CompletionMoment,
  CurrentActionCard,
  EmptyState,
  GoalCard,
  HabitRow,
  MomentumCard,
  ProgressRail,
  RecoveryCard,
  SectionHeader,
  SessionTimer,
} from '@/components/design';

const TYPE_SCALE = ['score', 'metric', 'title', 'headline', 'section', 'body', 'label', 'small', 'caption', 'micro'] as const;
const METER_COLORS = ['meterLow', 'meterMedium', 'meterHigh'] as const;
const STREAK_COLORS = ['streakFlame', 'streakFlameCore', 'streakFreeze', 'streakFreezeText', 'streakFreezeTint', 'streakFreezeEdge'] as const;

/** A colour swatch with its token name. */
function Swatch({ name, color, border }: { name: string; color: string; border: string }) {
  return (
    <View style={styles.swatchItem}>
      <View style={[styles.swatch, { backgroundColor: color, borderColor: border }]} />
      <ThemedText variant="micro" color="textTertiary">
        {name}
      </ThemedText>
    </View>
  );
}

/**
 * Phase 2 visual validation — hero objects first, then supporting language.
 * Not a product screen.
 */
export function DesignSystemPreviewScreen() {
  const theme = useTheme();

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <View style={styles.intro}>
          <ThemedText variant="micro" color="accentPrimary">
            PPS design language
          </ThemedText>
          <ThemedText variant="title">Progress · action · reward</ThemedText>
        </View>

        <MomentumCard
          score={64}
          weekChange={6}
          activeDays={5}
          tracks={[
            { key: "a", name: "Java", color: "teal", minutes: 135 },
            { key: "b", name: "English", color: "violet", minutes: 50 },
          ]}
          details={<ThemedText variant="small">Breakdown</ThemedText>}
        />
        <MomentumCard score={0} weekChange={0} activeDays={0} />

        <CurrentActionCard
          eyebrow="What to do now"
          title="Study Spring Boot"
          contribution="→ Junior Java Backend Developer"
          meta="24 / 60 min · Planned 60 min"
          action={{ title: 'Start session', onPress: () => undefined, testID: 'preview-start', play: true }}
          secondaryAction={{ title: 'Skip for today', onPress: () => undefined }}
          testID="preview-current-action"
        />

        <SectionHeader title="Destination" />
        <GoalCard
          title="Junior Java Backend Developer"
          statusLabel="In progress · this month"
          ratio={0.38}
          effortLabel="192 / 500 min"
          builtThrough={['Study Spring Boot', 'LeetCode drills', 'Interview prep']}
        />

        <SectionHeader title="Actions" />
        <HabitRow
          title="Study Spring Boot"
          goalTitle="Junior Java Backend Developer"
          progressLabel="24 / 60"
          ratio={0.4}
          status="open"
          testID="preview-habit-open"
        />
        <HabitRow
          title="LeetCode drills"
          goalTitle="Junior Java Backend Developer"
          progressLabel="2 / 2"
          ratio={1}
          status="done"
          statusLabel="Done today"
          testID="preview-habit-done"
        />
        <HabitRow
          title="English listening"
          progressLabel="—"
          status="minimum"
          statusLabel="Minimum kept the pace"
          ratio={0.35}
          testID="preview-habit-min"
        />
        <HabitRow
          title="Side project"
          progressLabel="—"
          status="skipped"
          statusLabel="Skipped · history intact"
          testID="preview-habit-skipped"
        />

        <SectionHeader title="Progress language" />
        <View style={styles.railDemo}>
          <ProgressRail ratio={0.62} height={12} />
          <ProgressRail ratio={0.38} color="momentumMedium" height={12} targetAt={0.5} />
          <ProgressRail ratio={1} color="statusSuccess" height={12} />
        </View>

        <SessionTimer
          elapsedLabel="00:37:24"
          targetTitle="Study Spring Boot"
          goalTitle="Junior Java Backend Developer"
          plannedMinutes={60}
          ratio={37 / 60}
          actions={
            <>
              <Button title="Finish" onPress={() => undefined} />
              <Button title="Keep working" variant="ghost" onPress={() => undefined} />
            </>
          }
          testID="preview-session-timer"
        />

        <CompletionMoment
          durationLabel="37 min"
          targetTitle="Study Spring Boot"
          goalTitle="Junior Java Backend Developer"
          goalRatio={0.42}
          contributionLines={['+1 completed session', 'Momentum 77 → 81']}
          testID="preview-completion"
        >
          <Button title="Save result" variant="secondary" onPress={() => undefined} />
        </CompletionMoment>

        <RecoveryCard
          reasons={['Low momentum']}
          totalMinutes={45}
          steps={[
            {
              id: 'h1',
              title: 'Study Spring Boot',
              minutes: 20,
              action: (
                <Button title="Start" size="sm" variant="secondary" onPress={() => undefined} />
              ),
            },
          ]}
          testID="preview-recovery"
        />

        <AIProposalCard
          title="Study Spring Boot"
          fields={[
            { label: 'Normal', value: '60 min' },
            { label: 'Minimum', value: '20 min' },
            { label: 'Schedule', value: 'Mon / Wed / Fri · 19:00–20:00' },
          ]}
          reason="Based on the availability you described."
          confirmAction={<Button title="Confirm" variant="secondary" onPress={() => undefined} />}
          editAction={<Button title="Edit" variant="secondary" onPress={() => undefined} />}
          testID="preview-ai-proposal"
        />

        <SectionHeader title="Track colors" />
        <View style={styles.swatchRow}>
          {TRACK_COLOR_KEYS.map((key) => {
            const name = `track${key[0].toUpperCase()}${key.slice(1)}`;
            return (
              <View key={key} style={styles.swatchItem}>
                <View style={[styles.trackTint, { backgroundColor: theme.colors[`${name}Tint` as keyof ThemeColors], borderColor: theme.colors.separator }]}>
                  <View style={[styles.trackDot, { backgroundColor: theme.colors[name as keyof ThemeColors] }]} />
                </View>
                <ThemedText variant="micro" color="textTertiary">
                  {key}
                </ThemedText>
              </View>
            );
          })}
        </View>

        <SectionHeader title="Meter, streak, contrast" />
        <View style={styles.swatchRow}>
          {[...METER_COLORS, ...STREAK_COLORS, 'accentContrastMuted' as const].map((name) => (
            <Swatch key={name} name={name} color={theme.colors[name]} border={theme.colors.separator} />
          ))}
        </View>

        <SectionHeader title="Type scale" />
        <View style={styles.typeList}>
          {TYPE_SCALE.map((variant) => (
            <ThemedText key={variant} variant={variant}>
              {variant} {typography[variant].fontSize}/{typography[variant].lineHeight}
            </ThemedText>
          ))}
        </View>

        <SectionHeader title="Quiet parts" />
        <View style={styles.chipRow}>
          <Chip label="Java" />
          <Chip label="Selected" selected />
          <Chip label="Success" tone="success" />
          <Chip label="Warning" tone="warning" />
        </View>

        <EmptyState
          headline="Build what you want to become."
          body="Create your first goal and start turning small actions into visible progress."
          actions={<Button title="Create goal" variant="secondary" onPress={() => undefined} />}
          testID="preview-empty"
        />

        <View style={[styles.footer, { borderColor: theme.colors.separator }]}>
          <ThemedText variant="caption" color="textTertiary">
            bg {theme.colors.backgroundPrimary} · surface {theme.colors.backgroundElevated} ·
            accent {theme.colors.accentPrimary}
          </ThemedText>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 20,
    paddingBottom: 48,
  },
  intro: {
    gap: 4,
    marginBottom: 4,
  },
  railDemo: {
    gap: 12,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  swatchItem: {
    alignItems: 'center',
    gap: 4,
  },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  trackTint: {
    width: 40,
    height: 40,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  typeList: {
    gap: 4,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  footer: {
    paddingTop: 20,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 8,
  },
});
