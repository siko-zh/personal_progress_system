import type { NotificationResponse } from 'expo-notifications';
import { Platform } from 'react-native';

import { loadPlanningCalendar } from '@/features/planning/planning-read-model';
import { t } from '@/lib/i18n';
import { getDeviceLocalData } from '@/local-data/native';
import { addDays, localDateOf, mondayOf } from '@/local-data/time';
import { useLocaleStore } from '@/store/locale';
import { useNotificationSettingsStore, type NotificationSettings } from '@/store/notification-settings';
import { PLAN_DAYS, planNotifications, type NotificationPlan } from './plan-notifications';

type Library = typeof import('expo-notifications');

export type NotificationPermission = 'granted' | 'denied' | 'undetermined' | 'unavailable';

/** iOS keeps at most 64 scheduled notifications. */
const MAX_SCHEDULED = 60;

/** Null on web and in builds without the native module, where requiring throws. */
function library(): Library | null {
  if (Platform.OS === 'web') return null;
  try {
    // Lazy require, as in widgets/index.ts.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as Library;
  } catch {
    return null;
  }
}

/** The message only for code errors: other errors could quote the user's data. */
function logNotificationError(error: unknown): void {
  const detail =
    error instanceof TypeError || error instanceof ReferenceError
      ? `${error.name}: ${error.message}`
      : error instanceof Error
        ? error.name
        : 'unknown error';
  console.error(`Notifications failed: ${detail}`);
}

async function createChannels(notifications: Library): Promise<void> {
  await notifications.setNotificationChannelAsync('focus', {
    name: t('Focus'),
    importance: notifications.AndroidImportance.HIGH,
  });
  await notifications.setNotificationChannelAsync('reminders', {
    name: t('Reminders'),
    importance: notifications.AndroidImportance.DEFAULT,
  });
}

async function loadPlan(settings: NotificationSettings): Promise<NotificationPlan> {
  const context = await getDeviceLocalData();
  const workspace = await context.repositories.workspace.get();
  if (!workspace?.onboardingCompletedAt) return { upcoming: [], relevant: [] };
  // May run without the app on screen: speak the workspace's language.
  useLocaleStore.setState({ locale: workspace.locale });
  const { planning, tracking } = context.repositories;
  const now = context.clock();
  const today = localDateOf(now, workspace.timezone);
  const to = addDays(today, PLAN_DAYS - 1);
  const monthStart = `${today.slice(0, 8)}01`;
  const weekStart = mondayOf(today);
  const [calendar, session, habits, entries] = await Promise.all([
    loadPlanningCalendar(context, today, to),
    tracking.getActiveSession(),
    planning.listHabits({ active: true }),
    tracking.listAllHabitEntries({ from: weekStart < monthStart ? weekStart : monthStart, to }),
  ]);
  return planNotifications({
    settings,
    now,
    timezone: workspace.timezone,
    tasks: calendar.days.flatMap((day) => day.scheduledActions),
    session,
    habits,
    entries,
  });
}

async function sync(): Promise<void> {
  const notifications = library();
  if (!notifications) return;
  try {
    await useNotificationSettingsStore.getState().restore();
    const { settings } = useNotificationSettingsStore.getState();
    if (!settings.planStart && !settings.focusEnd && !settings.eveningHabits) {
      await notifications.cancelAllScheduledNotificationsAsync();
      await notifications.dismissAllNotificationsAsync();
      return;
    }
    const { upcoming, relevant } = await loadPlan(settings);
    const plan = upcoming.slice(0, MAX_SCHEDULED);
    // Schedule first, cancel afterwards: a killed process must not leave the phone empty.
    if (plan.length > 0) await createChannels(notifications);
    for (const item of plan) {
      await notifications.scheduleNotificationAsync({
        identifier: item.id,
        content: { title: item.title, body: item.body, data: { url: item.url }, sound: 'default' },
        trigger: {
          type: notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(item.at),
          channelId: item.kind === 'FOCUS_END' ? 'focus' : 'reminders',
        },
      });
    }
    const wanted = new Set(plan.map((item) => item.id));
    for (const { identifier } of await notifications.getAllScheduledNotificationsAsync()) {
      if (!wanted.has(identifier)) await notifications.cancelScheduledNotificationAsync(identifier);
    }
    // Cards already in the shade that no longer apply.
    const current = new Set(relevant);
    for (const { request } of await notifications.getPresentedNotificationsAsync()) {
      if (!current.has(request.identifier)) await notifications.dismissNotificationAsync(request.identifier);
    }
  } catch (error) {
    logNotificationError(error);
  }
}

let running: Promise<void> | null = null;
let queued: Promise<void> | null = null;

/**
 * Brings the phone's scheduled notifications in line with local data. One run
 * at a time; calls made during a run share exactly one more. Never rejects.
 */
export function syncNotifications(): Promise<void> {
  if (!running) {
    running = sync().finally(() => {
      running = null;
    });
    return running;
  }
  queued ??= running.then(() => {
    queued = null;
    return syncNotifications();
  });
  return queued;
}

async function permission(request: boolean): Promise<NotificationPermission> {
  const notifications = library();
  if (!notifications) return 'unavailable';
  // Android 13 shows the permission prompt only once a channel exists.
  if (request) await createChannels(notifications);
  const result = request
    ? await notifications.requestPermissionsAsync()
    : await notifications.getPermissionsAsync();
  const provisional = result.ios?.status === notifications.IosAuthorizationStatus?.PROVISIONAL;
  return result.granted || (result.ios && provisional) ? 'granted' : result.status;
}

export const getNotificationPermission = () => permission(false);
export const requestNotificationPermission = () => permission(true);

/** Shows notifications that arrive while the app is open. */
export function showNotificationsInForeground(): void {
  try {
    library()?.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch (error) {
    logNotificationError(error);
  }
}

/** The last handled tap: a cold start can report it both ways. */
let handledTap: string | null = null;

/** Calls `open` with the screen of a tapped notification, including the one that started the app. */
export function listenForNotificationTaps(open: (url: string) => void): () => void {
  const notifications = library();
  if (!notifications) return () => {};
  const handle = (response: NotificationResponse) => {
    try {
      const { request, date } = response.notification;
      const tap = `${request.identifier}:${date}`;
      if (tap === handledTap) return;
      handledTap = tap;
      notifications.clearLastNotificationResponse();
      const url = request.content.data?.url;
      // Only in-app paths.
      if (typeof url === 'string' && /^\/(?!\/)/.test(url)) open(url);
    } catch (error) {
      logNotificationError(error);
    }
  };
  let remove = () => {};
  try {
    const subscription = notifications.addNotificationResponseReceivedListener(handle);
    remove = () => subscription.remove();
    const last = notifications.getLastNotificationResponse();
    if (last) handle(last);
  } catch (error) {
    logNotificationError(error);
  }
  return remove;
}
