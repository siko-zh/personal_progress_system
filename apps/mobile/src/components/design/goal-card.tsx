import { t, useTranslation } from '@/lib/i18n';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { ProgressRail } from './progress-rail';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { cardSurface, tactileStyle } from '@/components/ui/tactile';

export type GoalCardProps = {
  title: string;
  /** 0..1 effort toward an explicit target, if known */
  ratio?: number | null;
  /** e.g. "192 / 500 min" */
  effortLabel?: string | null;
  /** e.g. "In progress" */
  statusLabel?: string | null;
  /** habits / tasks that build this goal */
  builtThrough?: string[];
  children?: ReactNode;
  onPress?: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * A destination, not a record: dominant name, big % , trajectory rail,
 * accumulated effort, quiet "built through".
 */
export function GoalCard({
  title,
  ratio,
  effortLabel,
  statusLabel,
  builtThrough,
  children,
  onPress,
  testID,
  style,
}: GoalCardProps) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const showRail = ratio != null && ratio >= 0;
  const pct = Math.round((ratio ?? 0) * 100);

  const body = (
    <>
      <ThemedText variant="micro" color="accentPrimary">{t("TRACK")}</ThemedText>
      <ThemedText variant="title" numberOfLines={2} style={styles.title}>
        {title}
      </ThemedText>
      {statusLabel ? (
        <ThemedText variant="small" color="textTertiary">
          {statusLabel}
        </ThemedText>
      ) : null}

      {showRail ? (
        <View style={styles.progressBlock}>
          <View style={styles.pctRow}>
            <ThemedText variant="metric" color="accentPrimary" testID={testID ? `${testID}-pct` : undefined}>
              {pct}%
            </ThemedText>
            {effortLabel ? (
              <ThemedText variant="small" color="textSecondary">
                {effortLabel}
              </ThemedText>
            ) : null}
          </View>
          <ProgressRail
            ratio={ratio ?? 0}
            color="accentPrimary"
            height={10}
            testID={testID ? `${testID}-rail` : undefined}
          />
        </View>
      ) : null}

      {builtThrough && builtThrough.length > 0 ? (
        <View style={styles.builtBlock}>
          <ThemedText variant="caption" color="textTertiary">{t("Built through")}</ThemedText>
          <ThemedText variant="small" color="textSecondary" numberOfLines={2}>
            {builtThrough.slice(0, 4).join(' · ')}
          </ThemedText>
        </View>
      ) : null}

      {children}
    </>
  );

  const cardStyle = [
    styles.card,
    cardSurface(theme),
    { padding: theme.spacing.lg },
    style,
  ];

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={[title, statusLabel, effortLabel].filter(Boolean).join('. ')}
        onPress={onPress}
        style={({ pressed }) => [
          cardStyle,
          tactileStyle({ pressed, edgeColor: theme.colors.separator, depth: theme.edge.card, reducedMotion }),
        ]}>
        {body}
      </Pressable>
    );
  }

  return (
    <View testID={testID} style={cardStyle}>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 8,
    alignSelf: 'stretch',
  },
  title: {
    marginTop: -2,
  },
  progressBlock: {
    gap: 10,
    marginTop: 6,
  },
  pctRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  builtBlock: {
    gap: 4,
    marginTop: 4,
  },
});
