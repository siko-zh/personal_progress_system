import { Tabs } from 'expo-router';

import { AdaptiveTabBar } from '@/components/navigation/adaptive-tab-bar';
import { t, useTranslation } from '@/lib/i18n';

export default function TabsLayout() {
  "use no memo"; // Route titles follow the current locale.
  useTranslation();

  return (
    <Tabs
      // Back from Tracks or Profile returns to the tab they were opened from.
      backBehavior="history"
      tabBar={(props) => <AdaptiveTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        animation: 'none',
      }}>
      <Tabs.Screen name="index" options={{ title: t('Today') }} />
      <Tabs.Screen name="statistics" options={{ title: t('Statistics') }} />
      <Tabs.Screen name="calendar" options={{ title: t('Calendar') }} />
      <Tabs.Screen name="progress" options={{ title: t('Progress') }} />

      <Tabs.Screen name="analytics" options={{ href: null, title: t('Statistics') }} />
      <Tabs.Screen name="goals" options={{ href: null, title: t('Tracks') }} />
      <Tabs.Screen name="profile" options={{ href: null, title: t('Profile') }} />
    </Tabs>
  );
}
