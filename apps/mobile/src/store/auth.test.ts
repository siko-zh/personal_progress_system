import { useAuth } from './auth';

const mockStorage = new Map<string, string>();

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn((key: string) => Promise.resolve(mockStorage.get(key) ?? null)),
  setItemAsync: jest.fn((key: string, value: string) => {
    mockStorage.set(key, value);
    return Promise.resolve();
  }),
  deleteItemAsync: jest.fn((key: string) => {
    mockStorage.delete(key);
    return Promise.resolve();
  }),
}));

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

describe('auth store', () => {
  beforeEach(() => {
    mockStorage.clear();
    useAuth.setState({ status: 'signedOut', accessToken: null, refreshToken: null });
  });

  it('restores a saved session', async () => {
    mockStorage.set('pps.accessToken', 'access-1');
    mockStorage.set('pps.refreshToken', 'refresh-1');

    await useAuth.getState().restore();

    expect(useAuth.getState().status).toBe('signedIn');
    expect(useAuth.getState().accessToken).toBe('access-1');
  });

  it('stays signed out without saved tokens', async () => {
    await useAuth.getState().restore();

    expect(useAuth.getState().status).toBe('signedOut');
  });

  it('signs in and persists tokens', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(
        jsonResponse(200, {
          accessToken: 'access-2',
          refreshToken: 'refresh-2',
          tokenType: 'Bearer',
          expiresInSeconds: 900,
        }),
      ),
    ) as jest.Mock;

    await useAuth.getState().signIn('user@example.com', 'password123');

    expect(useAuth.getState().status).toBe('signedIn');
    expect(mockStorage.get('pps.accessToken')).toBe('access-2');
    expect(mockStorage.get('pps.refreshToken')).toBe('refresh-2');
  });

  it('failed sign-in keeps the user signed out', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(jsonResponse(401, { code: 'invalid_credentials' })),
    ) as jest.Mock;

    await expect(useAuth.getState().signIn('user@example.com', 'wrong')).rejects.toThrow();

    expect(useAuth.getState().status).toBe('signedOut');
    expect(mockStorage.size).toBe(0);
  });

  it('signs up then signs in', async () => {
    globalThis.fetch = jest.fn((url: string) => {
      if (typeof url === 'string' && url.endsWith('/auth/register')) {
        return Promise.resolve(jsonResponse(201, { id: 'user-1' }));
      }
      return Promise.resolve(
        jsonResponse(200, {
          accessToken: 'access-3',
          refreshToken: 'refresh-3',
          tokenType: 'Bearer',
          expiresInSeconds: 900,
        }),
      );
    }) as jest.Mock;

    await useAuth.getState().signUp('new@example.com', 'password123', 'Europe/Prague');

    expect(useAuth.getState().status).toBe('signedIn');
    expect(useAuth.getState().accessToken).toBe('access-3');
  });

  it('signs out and clears mockStorage', async () => {
    mockStorage.set('pps.accessToken', 'access-1');
    mockStorage.set('pps.refreshToken', 'refresh-1');
    useAuth.setState({ status: 'signedIn', accessToken: 'access-1', refreshToken: 'refresh-1' });
    globalThis.fetch = jest.fn(() => Promise.resolve(jsonResponse(204, null))) as jest.Mock;

    await useAuth.getState().signOut();

    expect(useAuth.getState().status).toBe('signedOut');
    expect(mockStorage.size).toBe(0);
  });
});
