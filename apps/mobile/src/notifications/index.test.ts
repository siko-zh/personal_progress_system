import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { DEFAULT_NOTIFICATION_SETTINGS, useNotificationSettingsStore } from '@/store/notification-settings';
import { listenForNotificationTaps, syncNotifications } from '.';

jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 5, HIGH: 6 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationChannelAsync: jest.fn(async () => null),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {}),
  getPresentedNotificationsAsync: jest.fn(async () => []),
  dismissNotificationAsync: jest.fn(async () => {}),
  dismissAllNotificationsAsync: jest.fn(async () => {}),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
}));

const library = jest.mocked(Notifications);

function response(identifier: string, url: unknown, date = 1) {
  return {
    notification: { date, request: { identifier, content: { data: { url } } } },
  } as unknown as Notifications.NotificationResponse;
}

async function seedTomorrow() {
  const data = await setupTestLocalData({ now: '2026-10-15T12:00:00.000Z', timezone: 'UTC', locale: 'ru' });
  data.useIds('task-1');
  await data.repositories.planning.createTask({
    title: 'Чтение',
    scheduledStart: '2026-10-16T14:00:00.000Z',
    scheduledEnd: '2026-10-16T14:30:00.000Z',
  });
  return data;
}

function enable() {
  useNotificationSettingsStore.setState({
    settings: { ...DEFAULT_NOTIFICATION_SETTINGS, planStart: true },
    restored: true,
  });
}

describe('syncNotifications', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    enable();
  });

  it('schedules first, then cancels what is no longer wanted', async () => {
    await seedTomorrow();
    library.getAllScheduledNotificationsAsync.mockResolvedValueOnce([
      { identifier: 'plan:task-1' },
      { identifier: 'plan:gone' },
    ] as Notifications.NotificationRequest[]);

    await syncNotifications();

    expect(library.scheduleNotificationAsync).toHaveBeenCalledWith({
      identifier: 'plan:task-1',
      content: {
        title: 'Чтение',
        body: 'Через 10 минут · 14:00–14:30',
        data: { url: '/focus/new?taskId=task-1' },
        sound: 'default',
      },
      trigger: { type: 'date', date: new Date('2026-10-16T13:50:00.000Z'), channelId: 'reminders' },
    });
    expect(library.cancelScheduledNotificationAsync.mock.calls).toEqual([['plan:gone']]);
    expect(library.scheduleNotificationAsync.mock.invocationCallOrder[0]).toBeLessThan(
      library.cancelScheduledNotificationAsync.mock.invocationCallOrder[0],
    );
    expect(library.cancelAllScheduledNotificationsAsync).not.toHaveBeenCalled();
  });

  const shown = (...identifiers: string[]) =>
    library.getPresentedNotificationsAsync.mockResolvedValueOnce(
      identifiers.map((identifier) => ({ request: { identifier } })) as Notifications.Notification[],
    );
  const dismissed = () => library.dismissNotificationAsync.mock.calls.map(([identifier]) => identifier);

  it('removes shown cards of a finished session and a completed action', async () => {
    const data = await seedTomorrow();
    data.setNow('2026-10-16T13:55:00.000Z');
    useNotificationSettingsStore.setState({
      settings: { ...DEFAULT_NOTIFICATION_SETTINGS, planStart: true, focusEnd: true },
    });
    const { tracking, planning } = data.repositories;
    const session = await tracking.startSession({ title: 'Deep work' });

    shown('plan:task-1', `focus:${session.id}`);
    await syncNotifications();
    expect(dismissed()).toEqual([]);

    await tracking.completeSession(session.id);
    await planning.updateTask('task-1', { status: 'COMPLETED' });
    shown('plan:task-1', `focus:${session.id}`);
    await syncNotifications();
    expect(dismissed()).toEqual(['plan:task-1', `focus:${session.id}`]);
  });

  it('removes every shown card once the data is gone', async () => {
    await setupTestLocalData({ workspace: false });
    shown('plan:task-1', 'evening:2026-10-15');
    await syncNotifications();
    expect(dismissed()).toEqual(['plan:task-1', 'evening:2026-10-15']);
  });

  it('plans nothing before onboarding', async () => {
    await setupTestLocalData({ onboarded: false });
    await syncNotifications();
    expect(library.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(library.getAllScheduledNotificationsAsync).toHaveBeenCalled();
  });

  it('only clears the phone when every kind is off, restoring the settings first', async () => {
    useNotificationSettingsStore.setState({ settings: { ...DEFAULT_NOTIFICATION_SETTINGS, planStart: true }, restored: false });
    jest.spyOn(SecureStore, 'getItemAsync').mockResolvedValueOnce(null);
    await syncNotifications();
    expect(library.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(library.dismissAllNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(library.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('runs one at a time and repeats once for calls made meanwhile', async () => {
    useNotificationSettingsStore.setState({ settings: DEFAULT_NOTIFICATION_SETTINGS });
    let release = () => {};
    library.cancelAllScheduledNotificationsAsync.mockImplementationOnce(
      () => new Promise<void>((resolve) => (release = resolve)),
    );
    const first = syncNotifications();
    let repeated = false;
    const second = syncNotifications().then(() => (repeated = true));
    const third = syncNotifications();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(library.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(repeated).toBe(false);
    release();
    await Promise.all([first, second, third]);
    expect(library.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(2);
  });

  it('keeps native errors to itself, without the user data', async () => {
    await seedTomorrow();
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    library.scheduleNotificationAsync.mockRejectedValueOnce(new Error('Чтение'));
    await expect(syncNotifications()).resolves.toBeUndefined();
    expect(log.mock.calls).toEqual([['Notifications failed: Error']]);
    log.mockRestore();
  });

  it('does nothing on web', async () => {
    const os = Platform.OS;
    Platform.OS = 'web';
    try {
      await syncNotifications();
    } finally {
      Platform.OS = os;
    }
    expect(library.cancelAllScheduledNotificationsAsync).not.toHaveBeenCalled();
    expect(library.getAllScheduledNotificationsAsync).not.toHaveBeenCalled();
  });
});

describe('listenForNotificationTaps', () => {
  beforeEach(() => jest.clearAllMocks());

  it('opens the tap that started the app once, then later taps', () => {
    const open = jest.fn();
    library.getLastNotificationResponse.mockReturnValueOnce(response('plan:1', '/focus/new?taskId=1'));
    const stop = listenForNotificationTaps(open);
    const [listener] = library.addNotificationResponseReceivedListener.mock.calls[0];

    listener(response('plan:1', '/focus/new?taskId=1'));
    expect(open.mock.calls).toEqual([['/focus/new?taskId=1']]);
    expect(library.clearLastNotificationResponse).toHaveBeenCalledTimes(1);

    listener(response('evening:2026-10-15', '/', 2));
    expect(open).toHaveBeenLastCalledWith('/');
    stop();
  });

  it('ignores anything that is not an in-app path', () => {
    const open = jest.fn();
    listenForNotificationTaps(open);
    const [listener] = library.addNotificationResponseReceivedListener.mock.calls[0];
    for (const [index, url] of ['https://example.com', '//example.com', 'session', 5, undefined].entries()) {
      listener(response(`x${index}`, url));
    }
    expect(open).not.toHaveBeenCalled();
  });
});
