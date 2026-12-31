import { act, fireEvent, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';

import { getNotificationPermission, requestNotificationPermission, syncNotifications } from '@/notifications';
import { useLocaleStore } from '@/store/locale';
import { DEFAULT_NOTIFICATION_SETTINGS, useNotificationSettingsStore } from '@/store/notification-settings';
import { renderWithClient } from '@/testing/render';
import { NotificationSettingsScreen } from './notification-settings-screen';

jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(async () => null), setItemAsync: jest.fn(async () => {}) }));
jest.mock('@/notifications', () => ({
  getNotificationPermission: jest.fn(async () => 'undetermined'),
  requestNotificationPermission: jest.fn(async () => 'granted'),
  syncNotifications: jest.fn(async () => {}),
}));

describe('NotificationSettingsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useLocaleStore.setState({ locale: 'ru' });
    useNotificationSettingsStore.setState({ settings: DEFAULT_NOTIFICATION_SETTINGS, restored: true });
  });

  it('asks for permission on the first switch, then saves and reschedules', async () => {
    const screen = await renderWithClient(<NotificationSettingsScreen />);
    await act(async () => fireEvent(await screen.findByTestId('notifications-planStart'), 'valueChange', true));

    expect(requestNotificationPermission).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(useNotificationSettingsStore.getState().settings.planStart).toBe(true));
    expect(useNotificationSettingsStore.getState().settings.planStartSince).not.toBeNull();
    expect(syncNotifications).toHaveBeenCalled();
    expect(screen.queryByTestId('notifications-blocked')).toBeNull();
  });

  it('stays off and explains when the phone refuses', async () => {
    jest.mocked(requestNotificationPermission).mockResolvedValueOnce('denied');
    const screen = await renderWithClient(<NotificationSettingsScreen />);
    await act(async () => fireEvent(await screen.findByTestId('notifications-focusEnd'), 'valueChange', true));

    expect(await screen.findByTestId('notifications-blocked')).toBeOnTheScreen();
    expect(screen.getByText('Открыть настройки телефона')).toBeOnTheScreen();
    expect(useNotificationSettingsStore.getState().settings.focusEnd).toBe(false);
    expect(syncNotifications).not.toHaveBeenCalled();
  });

  it('writes nothing over settings it cannot read', async () => {
    useNotificationSettingsStore.setState({ restored: false });
    jest.mocked(SecureStore.getItemAsync).mockRejectedValue(new Error('locked'));
    const screen = await renderWithClient(<NotificationSettingsScreen />);
    await act(async () => fireEvent(await screen.findByTestId('notifications-focusEnd'), 'valueChange', true));

    expect(await screen.findByText('Не удалось завершить операцию. Попробуйте ещё раз.')).toBeOnTheScreen();
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(null);
  });

  it('reschedules to the put-back settings when saving fails', async () => {
    jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('full'));
    const screen = await renderWithClient(<NotificationSettingsScreen />);
    await act(async () => fireEvent(await screen.findByTestId('notifications-focusEnd'), 'valueChange', true));

    expect(await screen.findByText('Не удалось завершить операцию. Попробуйте ещё раз.')).toBeOnTheScreen();
    expect(useNotificationSettingsStore.getState().settings.focusEnd).toBe(false);
    expect(syncNotifications).toHaveBeenCalledTimes(1);
  });

  it('does not take a failed permission request for consent', async () => {
    jest.mocked(requestNotificationPermission).mockRejectedValueOnce(new Error('channel'));
    const screen = await renderWithClient(<NotificationSettingsScreen />);
    await act(async () => fireEvent(await screen.findByTestId('notifications-planStart'), 'valueChange', true));

    expect(await screen.findByText('Не удалось завершить операцию. Попробуйте ещё раз.')).toBeOnTheScreen();
    expect(useNotificationSettingsStore.getState().settings.planStart).toBe(false);
  });

  it('keeps an unfinished time unsaved and warns about quiet hours', async () => {
    jest.mocked(getNotificationPermission).mockResolvedValue('granted');
    useNotificationSettingsStore.setState({
      settings: { ...DEFAULT_NOTIFICATION_SETTINGS, eveningHabits: true },
    });
    const screen = await renderWithClient(<NotificationSettingsScreen />);
    const field = await screen.findByTestId('notifications-eveningTime');

    await act(async () => fireEvent.changeText(field, '22'));
    expect(screen.getByText('Формат: ЧЧ:мм')).toBeOnTheScreen();
    expect(useNotificationSettingsStore.getState().settings.eveningTime).toBe('20:00');
    expect(syncNotifications).not.toHaveBeenCalled();

    await act(async () => fireEvent.changeText(field, '2230'));
    await waitFor(() => expect(useNotificationSettingsStore.getState().settings.eveningTime).toBe('22:30'));
    expect(screen.getByTestId('notifications-quiet-warning')).toBeOnTheScreen();
  });
});
