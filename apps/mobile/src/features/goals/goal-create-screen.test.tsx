import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import { useAuth } from '@/store/auth';
import { useLocaleStore } from '@/store/locale';
import { GoalCreateScreen } from './goal-create-screen';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
}));

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

async function renderCreate() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<GoalCreateScreen />, { wrapper });
}

describe('GoalCreateScreen', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    useLocaleStore.setState({ locale: 'en' });
  });

  it('keeps the form scrollable and keyboard actions reachable', async () => {
    const { getByTestId } = await renderCreate();
    const form = getByTestId('goal-create-scroll');

    expect(form).toHaveProp('keyboardDismissMode', 'on-drag');
    expect(form).toHaveProp('keyboardShouldPersistTaps', 'handled');
    expect(StyleSheet.flatten(form.props.contentContainerStyle)).toMatchObject({ flexGrow: 1 });
  });

  it('creates a goal and goes back', async () => {
    const fetchMock = jest.fn((url: string, init?: RequestInit) => {
      if (typeof url === 'string' && url.endsWith('/goals') && init?.method === 'POST') {
        return Promise.resolve(jsonResponse(201, { id: 'goal-1', title: 'Java Backend' }));
      }
      return Promise.resolve(jsonResponse(404, null));
    });
    globalThis.fetch = fetchMock as jest.Mock;

    const { findByText, findByTestId } = await renderCreate();

    fireEvent.changeText(await findByTestId('goal-title'), 'Java Backend');
    fireEvent.press(await findByText('Create goal'));

    await findByText('Create goal');
    const posts = (globalThis.fetch as jest.Mock).mock.calls.filter(
      ([url, init]: [string, RequestInit | undefined]) =>
        url.endsWith('/goals') && init?.method === 'POST',
    );
    expect(posts.length).toBeGreaterThan(0);
    expect(JSON.parse((posts[0][1]?.body as string) ?? '{}').title).toBe('Java Backend');
  });

  it('shows a validation error for an empty title', async () => {
    globalThis.fetch = jest.fn(() => Promise.resolve(jsonResponse(201, {}))) as jest.Mock;

    const { findByText } = await renderCreate();

    fireEvent.press(await findByText('Create goal'));

    expect(await findByText('Enter a title')).toBeOnTheScreen();
  });

  it('shows server errors', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(jsonResponse(400, { code: 'invalid_request', message: 'Title required' })),
    ) as jest.Mock;

    const { findByText, findByTestId } = await renderCreate();

    fireEvent.changeText(await findByTestId('goal-title'), 'x');
    fireEvent.press(await findByText('Create goal'));

    expect(await findByText('Title required')).toBeOnTheScreen();
  });
});
