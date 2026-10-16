import { t, useTranslation, enumLabel, errorMessage } from '@/lib/i18n';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ActionRow } from '@/components/ui/action-row';
import { BackButton } from '@/components/ui/back-button';
import { ErrorView } from '@/components/ui/states';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { OptionRow } from '@/components/option-row';
import { Screen } from '@/components/ui/screen';
import { SectionLabel } from '@/components/section-label';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection } from '@/lib/haptics';
import { useAiAssistantAvailable } from '@/features/ai/availability';
import { useGoals } from '@/features/goals/use-goals';
import { useAllHabits } from '@/features/tracking/use-tracking';
import { useLocaleStore } from '@/store/locale';
import { useThemeStore } from '@/store/theme';
import type { AppLocale } from '@/lib/locale-storage';
import type { ThemeMode } from '@/lib/theme-storage';
import { useProfile, useUpdateWorkspace } from './use-profile';

const THEME_OPTIONS: { mode: ThemeMode; title: string; meta: string }[] = [
  { mode: 'system', title: 'System', meta: 'Follow the device theme' },
  { mode: 'light', title: 'Light', meta: 'Cool daylight surfaces' },
  { mode: 'dark', title: 'Dark', meta: 'Near-black surfaces' },
];

const LANGUAGE_OPTIONS: { locale: AppLocale; title: string; meta: string }[] = [
  { locale: 'ru', title: 'Русский', meta: 'Интерфейс приложения на русском' },
  { locale: 'en', title: 'English', meta: 'App interface in English' },
];

function SystemRow({
  icon,
  label,
  value,
  onPress,
  testID,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  onPress?: () => void;
  testID?: string;
}) {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  useTranslation();
  const theme = useTheme();
  return (
    <ActionRow
      title={label}
      description={value}
      onPress={onPress}
      tone="transparent"
      testID={testID}
      leading={
        <Ionicons name={icon} size={18} color={theme.colors.accentPrimary} />
      }
      trailing={
        onPress ? (
          <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
        ) : null
      }
    />
  );
}

export function ProfileScreen() {
  "use no memo"; // Formatting helpers read the current language; do not cache their output.
  const aiAvailable = useAiAssistantAvailable();
  useTranslation();
  const profile = useProfile();
  const goals = useGoals();
  const habits = useAllHabits();
  const theme = useTheme();
  const router = useRouter();
  const updateWorkspace = useUpdateWorkspace();
  const themeMode = useThemeStore((state) => state.mode);
  const setThemeMode = useThemeStore((state) => state.setMode);
  const locale = useLocaleStore((state) => state.locale);
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  if (profile.isPending || goals.isPending || habits.isPending) {
    return <Screen><LoadingSkeleton /></Screen>;
  }

  const error = profile.error ?? goals.error ?? habits.error;
  if (error) {
    return (
      <Screen>
        <ErrorView
          message={error instanceof Error ? errorMessage(error) : t("Request failed")}
          onRetry={() => {
            void profile.refetch();
            void goals.refetch();
            void habits.refetch();
          }}
        />
      </Screen>
    );
  }

  if (!profile.data) return <Screen><LoadingSkeleton /></Screen>;

  const goalCount = (goals.data ?? []).filter((goal) => goal.status !== 'ARCHIVED').length;
  const habitCount = (habits.data ?? []).length;
  const name = profile.data.displayName ?? t("My system");
  const initial = profile.data.displayName?.trim().charAt(0).toLocaleUpperCase() ?? '';

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list}>
        <BackButton />
        <View
          style={[
            styles.identity,
            {
              backgroundColor: theme.colors.accentFaint,
              borderColor: theme.colors.accentBorder,
              borderRadius: theme.radius.xl,
            },
          ]}>
          <View style={[styles.identityMark, { borderColor: theme.colors.accentPrimary }]} testID="profile-initial">
            {initial ? (
              <ThemedText variant="title" color="accentPrimary">{initial}</ThemedText>
            ) : (
              <Ionicons name="person-outline" size={22} color={theme.colors.accentPrimary} />
            )}
          </View>
          <View style={styles.identityCopy}>
            <ThemedText variant="section" color="accentPrimary">{t("My personal system")}</ThemedText>
            <ThemedText variant="feature">{name}</ThemedText>
            <ThemedText variant="small" color="textSecondary">
              {goalCount + habitCount > 0
                ? t("Your directions and repeated actions are taking shape.")
                : t("Start with a direction, then build it through small actions.")}
            </ThemedText>
          </View>
          <View style={[styles.stats, { borderTopColor: theme.colors.separator }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${goalCount} ${t("Tracks")}`}
              onPress={() => router.push('/goals')}
              style={({ pressed }) => [styles.stat, pressed && styles.pressed]}
              testID="profile-open-tracks">
              <ThemedText variant="metric" color="accentPrimary">{goalCount}</ThemedText>
              <ThemedText variant="caption" color="accentPrimary">{t("Tracks")} ›</ThemedText>
            </Pressable>
            <View style={styles.stat}><ThemedText variant="metric">{habitCount}</ThemedText><ThemedText variant="caption" color="textTertiary">{t("Habits")}</ThemedText></View>
          </View>
        </View>

        <View style={styles.section}>
          <SectionLabel>{t("How the system works for you")}</SectionLabel>
          <SystemRow icon="options-outline" label={t('Personalization')} value={t('Edit your answers and preferences')} onPress={() => router.push('/personalization')} testID="open-personalization" />
          <SystemRow icon="save-outline" label={t('Backup and local data')} value={t('Export, restore or delete your local data')} onPress={() => router.push('/data-settings')} testID="open-data-settings" />
          <SystemRow
            icon="sparkles-outline"
            label={t('AI assistant')}
            value={aiAvailable ? t('On · your own key') : t('Off · add your API key to turn it on')}
            onPress={() => router.push('/ai-settings')}
            testID="open-ai-settings"
          />
          <SystemRow
            icon="calendar-outline"
            label={t("Availability")}
            value={t("Set when you can work during the week")}
            onPress={() => router.push('/schedule')}
            testID="open-availability"
          />
          <SystemRow
            icon="navigate-outline"
            label={t("Planning mode")}
            value={profile.data.planningMode ? enumLabel(profile.data.planningMode) : t("Not set yet")}
          />
          <SystemRow
            icon="chatbubble-ellipses-outline"
            label={t("Feedback style")}
            value={profile.data.preferredFeedbackStyle ? enumLabel(profile.data.preferredFeedbackStyle) : t("Not set yet")}
          />
          <ThemedText variant="small" color="textTertiary">
            {t("Planning mode and feedback style are saved for future suggestions and do not change the app yet.")}
          </ThemedText>
        </View>

        <View style={styles.section}>
          <SectionLabel>{locale === 'ru' ? 'Язык' : t("Language")}</SectionLabel>
          <View style={[styles.settingsGroup, { backgroundColor: theme.colors.backgroundElevated, borderRadius: theme.radius.lg }]}>
            {LANGUAGE_OPTIONS.map((option) => (
              <OptionRow
                key={option.locale}
                title={t(option.title)}
                meta={t(option.meta)}
                selected={locale === option.locale}
                onSelect={() => {
                  void hapticSelection();
                  if (!updateWorkspace.isPending) updateWorkspace.mutate({ locale: option.locale });
                }}
                testID={`language-${option.locale}`}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <SectionLabel>{t("Appearance")}</SectionLabel>
          <View style={[styles.settingsGroup, { backgroundColor: theme.colors.backgroundElevated, borderRadius: theme.radius.lg }]}>
            {THEME_OPTIONS.map((option) => (
              <OptionRow
                key={option.mode}
                title={t(option.title)}
                meta={t(option.meta)}
                selected={themeMode === option.mode}
                onSelect={() => {
                  void hapticSelection();
                  void setThemeMode(option.mode);
                }}
                testID={`theme-${option.mode}`}
              />
            ))}
          </View>
        </View>

        <View style={styles.footer}>
          {updateWorkspace.error ? <ErrorView message={errorMessage(updateWorkspace.error)} onRetry={() => updateWorkspace.reset()} /> : null}
          <ThemedText variant="small" color="textSecondary">{t('Your data stays on this device.')}</ThemedText>
          <ThemedText variant="caption" color="textTertiary">
            Personal Progress System · v{appVersion}
          </ThemedText>
          {__DEV__ ? (
            <Pressable onPress={() => router.push('/design-system')} testID="open-design-system">
              <ThemedText variant="caption" color="textTertiary">{t("Design system preview")}</ThemedText>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  list: { gap: 32, paddingBottom: 48 },
  identity: { gap: 16, padding: 20, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  identityMark: { width: 56, height: 56, borderRadius: 28, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  identityCopy: { gap: 4 },
  stats: { flexDirection: 'row', gap: 32, paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth },
  stat: { gap: 1 },
  section: { gap: 8 },
  settingsGroup: { paddingHorizontal: 12 },
  footer: { gap: 8, alignItems: 'center', paddingTop: 8 },
});
