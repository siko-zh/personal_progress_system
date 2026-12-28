import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { themeForScheme } from '@/theme';
import { QuickAddScreen } from './quick-add-screen';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockDismissTo = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    dismissTo: mockDismissTo,
    back: mockBack,
  }),
}));

async function renderScreen() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { ...(await render(<QuickAddScreen />, { wrapper })), client };
}

describe('QuickAddScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockReplace.mockClear();
    mockDismissTo.mockClear();
    mockBack.mockClear();
  });

  it('routes planning and creation actions including Track to working flows', async () => {
    const { getByTestId, unmount, client } = await renderScreen();

    await fireEvent.press(getByTestId('quick-schedule-focus'));
    await fireEvent.press(getByTestId('quick-add-habit'));
    await fireEvent.press(getByTestId('quick-add-task'));
    await fireEvent.press(getByTestId('quick-add-track'));
    await fireEvent.press(getByTestId('quick-add-event'));
    await fireEvent.press(getByTestId('quick-ask-pps'));
    await fireEvent.press(getByTestId('quick-log-work'));
    await fireEvent.press(getByTestId('quick-add-close'));

    expect(mockDismissTo).toHaveBeenCalledWith('/calendar');
    expect(mockPush).toHaveBeenCalledWith('/habits/new');
    expect(mockPush).toHaveBeenCalledWith('/tasks/new');
    expect(mockPush).toHaveBeenCalledWith('/goals/new');
    expect(mockPush).toHaveBeenCalledWith('/planner/commitment');
    expect(mockPush).toHaveBeenCalledWith('/schedule');
    expect(mockPush).toHaveBeenCalledWith('/log');
    expect(mockBack).toHaveBeenCalled();
    await unmount();
    client.clear();
  });

  it('gives an item its palette square and keeps it pressable', async () => {
    const { getByTestId, unmount, client } = await renderScreen();

    expect(getByTestId('quick-add-habit-icon')).toHaveStyle({
      backgroundColor: themeForScheme('light').colors.trackTealFill,
    });
    await fireEvent.press(getByTestId('quick-add-habit-icon'));

    expect(mockPush).toHaveBeenCalledWith('/habits/new');
    await unmount();
    client.clear();
  });

  it('opens focus setup before creating a WorkSession', async () => {
    const { getByTestId, unmount, client } = await renderScreen();

    await fireEvent.press(getByTestId('quick-start-focus'));

    expect(mockPush).toHaveBeenCalledWith('/focus/new');
    await unmount();
    client.clear();
  });
});
