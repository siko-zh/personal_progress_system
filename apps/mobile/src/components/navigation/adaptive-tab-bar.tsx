import { Ionicons } from '@expo/vector-icons';
import { Tabs, useRouter, type Href } from 'expo-router';
import { useEffect, useState, type ComponentProps } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PageTitle } from '@/components/page-title';
import { ThemedText } from '@/components/themed-text';
import { tactileStyle } from '@/components/ui/tactile';
import { useTheme } from '@/hooks/use-theme';
import { t, useTranslation } from '@/lib/i18n';
import { size } from '@/theme/spacing';
import { hapticCommit, hapticSelection } from '@/lib/haptics';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const PRIMARY_ROUTES = [
  { name: 'index', label: 'Today', icon: 'today-outline', activeIcon: 'today' },
  { name: 'statistics', label: 'Statistics', icon: 'stats-chart-outline', activeIcon: 'stats-chart' },
  { name: 'calendar', label: 'Calendar', icon: 'calendar-outline', activeIcon: 'calendar' },
  { name: 'progress', label: 'Progress', icon: 'trending-up-outline', activeIcon: 'trending-up' },
] as const;

function useKeyboardVisible() {
  const [visible, setVisible] = useState(() => Keyboard.isVisible());

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, () => setVisible(true));
    const hide = Keyboard.addListener(hideEvent, () => setVisible(false));

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return visible;
}

export function AdaptiveTabBar({ state, descriptors, navigation }: TabBarProps) {
  "use no memo"; // Labels follow the current locale and must not be cached.
  useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();
  const reducedMotion = useReducedMotion();
  // At 320 px the side margins give way so that «Статистика» fits whole.
  const narrow = useWindowDimensions().width < 360;

  const renderRoute = (routeName: (typeof PRIMARY_ROUTES)[number]['name']) => {
    const config = PRIMARY_ROUTES.find((item) => item.name === routeName)!;
    const routeIndex = state.routes.findIndex((route) => route.name === routeName);
    if (routeIndex < 0) return null;

    const route = state.routes[routeIndex];
    const descriptor = descriptors[route.key];
    const focused = state.index === routeIndex;
    const label = t(config.label);
    const accessibilityLabel = descriptor.options.tabBarAccessibilityLabel ?? label;

    const open = () => {
      const event = navigation.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });
      if (!focused && !event.defaultPrevented) {
        void hapticSelection();
        navigation.navigate(route.name, route.params);
      }
    };

    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ selected: focused }}
        onPress={open}
        onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
        hitSlop={4}
        style={({ pressed }) => [styles.item, pressed && styles.pressed]}
        testID={`tab-${routeName}`}>
        <View
          testID={focused ? `tab-pill-${routeName}` : undefined}
          style={[
            styles.pill,
            {
              backgroundColor: focused ? theme.colors.accentSoft : 'transparent',
              borderRadius: theme.radius.full,
            },
          ]}>
          <Ionicons
            name={(focused ? config.activeIcon : config.icon) as keyof typeof Ionicons.glyphMap}
            size={20}
            color={focused ? theme.colors.accentPrimary : theme.colors.textSecondary}
          />
        </View>
        <ThemedText
          variant="micro"
          color={focused ? 'accentPrimary' : 'textSecondary'}
          numberOfLines={1}
          style={[{ fontWeight: focused ? '700' : '500' }, narrow && styles.narrowLabel]}>
          {label}
        </ThemedText>
      </Pressable>
    );
  };

  // The focused tab names the browser tab, also while the keyboard hides the bar.
  const pageTitle = <PageTitle title={descriptors[state.routes[state.index]?.key]?.options.title} />;
  if (keyboardVisible) return pageTitle;

  return (
    <>
      {pageTitle}
      <View
        testID="adaptive-tab-bar"
        style={[
          styles.bar,
          {
            backgroundColor: theme.colors.backgroundElevated,
            borderTopColor: theme.colors.separator,
            paddingBottom: insets.bottom,
            paddingLeft: insets.left,
            paddingRight: insets.right,
          },
        ]}>
        <View testID="adaptive-tab-bar-row" style={[styles.row, narrow && styles.narrowRow]}>
          {renderRoute('index')}
          {renderRoute('statistics')}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Quick add')}
            onPress={() => {
              void hapticCommit();
              router.push('/quick-add' as Href);
            }}
            style={({ pressed }) => [
              styles.quickAdd,
              narrow && styles.narrowQuickAdd,
              {
                backgroundColor: theme.colors.accentCta,
                borderRadius: theme.radius.full,
              },
              tactileStyle({
                pressed,
                edgeColor: theme.colors.accentCtaEdge,
                depth: theme.edge.control,
                reducedMotion,
              }),
            ]}
            testID="tab-quick-add">
            <Ionicons name="add" size={26} color={theme.colors.accentCtaText} />
          </Pressable>
          {renderRoute('calendar')}
          {renderRoute('progress')}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderTopWidth: 2,
  },
  row: {
    height: size.tabbar,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  item: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  pill: {
    width: 52,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.72,
  },
  quickAdd: {
    width: size.controlLg,
    height: size.controlLg,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 8,
  },
  narrowRow: { paddingHorizontal: 2 },
  narrowQuickAdd: { marginHorizontal: 4 },
  narrowLabel: { fontSize: 10 },
});
