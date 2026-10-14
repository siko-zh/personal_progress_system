import { t, useTranslation } from '@/lib/i18n';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

export type CurrentActionCardProps = {
  eyebrow?: string;
  title: string;
  contribution?: string | null;
  /** Opens the track the action builds; the contribution line becomes a link. */
  onContributionPress?: () => void;
  meta?: string | null;
  progress?: ReactNode;
  action: ReactNode;
  secondaryAction?: ReactNode;
  tone?: 'accent' | 'neutral';
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/** The command-center object: action first, destination visibly attached. */
export function CurrentActionCard({
  eyebrow = t("What matters now"),
  title,
  contribution,
  onContributionPress,
  meta,
  progress,
  action,
  secondaryAction,
  tone = 'accent',
  testID,
  style,
}: CurrentActionCardProps) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  const accent = tone === 'accent';

  return (
    <View
      testID={testID}
      style={[
        styles.field,
        {
          backgroundColor: accent ? theme.colors.accentFaint : theme.colors.backgroundElevated,
          borderColor: accent ? theme.colors.accentBorder : theme.colors.separator,
          borderRadius: theme.radius.xl,
          boxShadow: accent ? theme.shadow.glowSoft : theme.shadow.sm,
        },
        style,
      ]}>
      <View
        style={[
          styles.ambient,
          { backgroundColor: accent ? theme.colors.accentSoft : theme.colors.backgroundSecondary },
        ]}
      />
      <View style={styles.eyebrowRow}>
        <View style={[styles.nowMark, { borderColor: theme.colors.accentPrimary }]}>
          <View style={[styles.nowCore, { backgroundColor: theme.colors.accentPrimary }]} />
        </View>
        <ThemedText variant="section" color={accent ? 'accentPrimary' : 'textTertiary'}>
          {eyebrow}
        </ThemedText>
      </View>

      <View style={styles.story}>
        <View style={styles.path}>
          <View style={[styles.pathNode, { backgroundColor: theme.colors.accentPrimary }]} />
          <View style={[styles.pathLine, { backgroundColor: theme.colors.accentBorder }]} />
          <View style={[styles.pathDestination, { borderColor: theme.colors.accentBorder }]} />
        </View>
        <View style={styles.storyCopy}>
          <ThemedText variant="feature" numberOfLines={3} style={styles.title}>
            {title}
          </ThemedText>
          {meta ? (
            <ThemedText variant="small" color="textSecondary">{meta}</ThemedText>
          ) : null}
          {progress ? <View style={styles.progress}>{progress}</View> : null}
          {contribution ? (
            <Pressable
              style={styles.destination}
              disabled={!onContributionPress}
              onPress={onContributionPress}
              accessibilityRole={onContributionPress ? 'link' : undefined}
              testID={testID ? `${testID}-contribution` : undefined}>
              <ThemedText variant="caption" color="textTertiary">{t("Builds toward")}</ThemedText>
              <ThemedText
                variant="body"
                color={onContributionPress ? 'accentPrimary' : 'textPrimary'}
                numberOfLines={2}>
                {contribution.replace(/^→\s*/, '')}
              </ThemedText>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.action}>{action}</View>
      {secondaryAction ? <View style={styles.secondary}>{secondaryAction}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { alignSelf: 'stretch', gap: 16, padding: 20, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  ambient: { position: 'absolute', width: 180, height: 180, borderRadius: 90, right: -96, bottom: -100, opacity: 0.55, pointerEvents: 'none' },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nowMark: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  nowCore: { width: 6, height: 6, borderRadius: 3 },
  story: { flexDirection: 'row', gap: 12 },
  path: { width: 12, alignItems: 'center', paddingVertical: 7 },
  pathNode: { width: 9, height: 9, borderRadius: 5 },
  pathLine: { width: 1, flex: 1, minHeight: 42, opacity: 0.8 },
  pathDestination: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.5 },
  storyCopy: { flex: 1, gap: 6 },
  title: { marginTop: -2 },
  progress: { paddingVertical: 4 },
  destination: { gap: 1, paddingTop: 6 },
  action: { alignSelf: 'stretch' },
  secondary: { alignSelf: 'center', marginTop: -6 },
});
