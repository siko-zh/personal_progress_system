import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/store/auth';
import { SessionCompleteScreen } from './session-complete-screen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack }),
  useLocalSearchParams: () => ({ sessionId: 'session-1' }),
}));

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

async function renderComplete() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<SessionCompleteScreen />, { wrapper });
}

describe('SessionCompleteScreen', () => {
  beforeEach(() => {
    useAuth.setState({ status: 'signedIn', accessToken: 'access', refreshToken: 'refresh' });
    mockBack.mockClear();
  });

  it('completes with an optional result', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(jsonResponse(200, { id: 'session-1', status: 'COMPLETED' })),
    ) as jest.Mock;

    const { findByText, findByTestId } = await renderComplete();

    fireEvent.changeText(await findByTestId('session-result'), 'JWT implemented');
    fireEvent.press(await findByText('Save'));

    await findByText('Save');
    const completes = (globalThis.fetch as jest.Mock).mock.calls.filter(
      ([url, init]: [string, RequestInit | undefined]) =>
        url.endsWith('/work-sessions/session-1/complete') && init?.method === 'POST',
    );
    expect(completes.length).toBeGreaterThan(0);
    expect(JSON.parse((completes[0][1]?.body as string) ?? '{}')).toMatchObject({
      resultNote: 'JWT implemented',
    });
    expect(mockBack).toHaveBeenCalled();
  });

  it('discards the session', async () => {
    globalThis.fetch = jest.fn(() => Promise.resolve(jsonResponse(204, null))) as jest.Mock;

    const { findByText } = await renderComplete();

    fireEvent.press(await findByText('Discard session'));

    await findByText('Discard session');
    const abandons = (globalThis.fetch as jest.Mock).mock.calls.filter(
      ([url, init]: [string, RequestInit | undefined]) =>
        url.endsWith('/work-sessions/session-1/abandon') && init?.method === 'POST',
    );
    expect(abandons.length).toBeGreaterThan(0);
    expect(mockBack).toHaveBeenCalled();
  });
});
