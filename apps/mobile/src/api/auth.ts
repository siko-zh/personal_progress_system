import { API_BASE_URL } from './config';

export type ApiErrorBody = {
  code?: string;
  message?: string;
};

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(status: number, body: ApiErrorBody | null) {
    super(body?.message ?? `Request failed with status ${status}`);
    this.status = status;
    this.code = body?.code;
  }
}

export type TokenPair = {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInSeconds: number;
};

export type RegisterPayload = {
  email: string;
  password: string;
  timezone: string;
  locale?: string;
};

async function parseBody(response: Response): Promise<ApiErrorBody | null> {
  try {
    return (await response.json()) as ApiErrorBody;
  } catch {
    return null;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  if (!response.ok) {
    throw new ApiError(response.status, await parseBody(response));
  }
  return (await response.json()) as T;
}

export function registerRequest(payload: RegisterPayload): Promise<{ id: string }> {
  return request('/auth/register', { method: 'POST', body: JSON.stringify(payload) });
}

export function loginRequest(email: string, password: string): Promise<TokenPair> {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function refreshRequest(refreshToken: string): Promise<TokenPair> {
  return request('/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  });
}

export async function logoutRequest(refreshToken: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/auth/logout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (!response.ok && response.status !== 401) {
    throw new ApiError(response.status, await parseBody(response));
  }
}

export type AuthFetchCallbacks = {
  getAccessToken: () => string | null;
  getRefreshToken: () => string | null;
  onRefreshed: (tokens: TokenPair) => Promise<void> | void;
  onRefreshFailed: () => Promise<void> | void;
};

export async function authedFetch(
  path: string,
  init: RequestInit | undefined,
  callbacks: AuthFetchCallbacks,
): Promise<Response> {
  const send = (token: string | null) =>
    fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

  const response = await send(callbacks.getAccessToken());
  if (response.status !== 401) {
    return response;
  }

  const refreshToken = callbacks.getRefreshToken();
  if (!refreshToken) {
    await callbacks.onRefreshFailed();
    return response;
  }

  try {
    const tokens = await refreshRequest(refreshToken);
    await callbacks.onRefreshed(tokens);
  } catch {
    await callbacks.onRefreshFailed();
    return response;
  }

  return send(callbacks.getAccessToken());
}
