import { authedFetch } from './auth';

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

describe('authedFetch', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('passes through successful responses', async () => {
    globalThis.fetch = jest.fn(() => Promise.resolve(jsonResponse(200, { ok: true }))) as jest.Mock;
    const callbacks = {
      getAccessToken: () => 'access-1',
      getRefreshToken: () => 'refresh-1',
      onRefreshed: jest.fn(),
      onRefreshFailed: jest.fn(),
    };

    const response = await authedFetch('/goals', undefined, callbacks);

    expect(response.status).toBe(200);
    expect(callbacks.onRefreshed).not.toHaveBeenCalled();
  });

  it('refreshes once on 401 and retries', async () => {
    const calls: string[] = [];
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      calls.push(url);
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          jsonResponse(200, {
            accessToken: 'access-2',
            refreshToken: 'refresh-2',
            tokenType: 'Bearer',
            expiresInSeconds: 900,
          }),
        );
      }
      const auth = (init?.headers as Record<string, string> | undefined)?.Authorization;
      if (auth === 'Bearer access-2') {
        return Promise.resolve(jsonResponse(200, { ok: true }));
      }
      return Promise.resolve(jsonResponse(401, { code: 'invalid_token' }));
    }) as jest.Mock;

    let stored = { accessToken: 'access-1', refreshToken: 'refresh-1' };
    const response = await authedFetch('/goals', undefined, {
      getAccessToken: () => stored.accessToken,
      getRefreshToken: () => stored.refreshToken,
      onRefreshed: (tokens) => {
        stored = { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
      },
      onRefreshFailed: jest.fn(),
    });

    expect(response.status).toBe(200);
    expect(stored.accessToken).toBe('access-2');
    expect(calls.filter((url) => url.endsWith('/goals'))).toHaveLength(2);
  });

  it('signs out when refresh fails', async () => {
    globalThis.fetch = jest.fn((url: string) => {
      if (typeof url === 'string' && url.endsWith('/auth/refresh')) {
        return Promise.resolve(jsonResponse(401, { code: 'invalid_refresh_token' }));
      }
      return Promise.resolve(jsonResponse(401, { code: 'invalid_token' }));
    }) as jest.Mock;
    const onRefreshFailed = jest.fn();

    const response = await authedFetch('/goals', undefined, {
      getAccessToken: () => 'access-1',
      getRefreshToken: () => 'refresh-1',
      onRefreshed: jest.fn(),
      onRefreshFailed,
    });

    expect(response.status).toBe(401);
    expect(onRefreshFailed).toHaveBeenCalledTimes(1);
  });
});
