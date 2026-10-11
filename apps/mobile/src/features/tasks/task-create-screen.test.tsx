import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { TaskCreateScreen } from './task-create-screen';

const mockBack = jest.fn();
const mockDismissTo = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, dismissTo: mockDismissTo }),
}));

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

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
  return { ...(await render(<TaskCreateScreen />, { wrapper })), client };
}

describe('TaskCreateScreen', () => {
  beforeEach(() => {
    mockBack.mockClear();
    mockDismissTo.mockClear();
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
  });

  it('captures a schedulable task and returns to Calendar', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(jsonResponse(201, { id: 'task-1', title: 'Draft outline' })),
    ) as jest.Mock;
    const { getByTestId, unmount, client } = await renderScreen();

    await fireEvent.changeText(getByTestId('task-title'), 'Draft outline');
    await fireEvent.changeText(getByTestId('task-estimate'), '45');
    await fireEvent.press(getByTestId('task-save'));

    await waitFor(() => expect(mockDismissTo).toHaveBeenCalledWith('/calendar'));
    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/tasks'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ title: 'Draft outline', estimatedMinutes: 45 }),
      }),
    );

    await unmount();
    client.clear();
  });
});
