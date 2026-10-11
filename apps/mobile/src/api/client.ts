import { ApiError, authedFetch } from './auth';
import { useAuth } from '@/store/auth';

async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) {
    return undefined as T;
  }
  const body = (await response.json().catch(() => null)) as T | null;
  if (!response.ok) {
    throw new ApiError(
      response.status,
      body as { code?: string; message?: string } | null,
    );
  }
  return body as T;
}

function callbacks() {
  const state = useAuth.getState();
  return {
    getAccessToken: () => useAuth.getState().accessToken,
    getRefreshToken: () => useAuth.getState().refreshToken,
    onRefreshed: state.handleRefreshed,
    onRefreshFailed: state.signOut,
  };
}

export async function apiGet<T>(path: string): Promise<T> {
  const response = await authedFetch(path, { method: 'GET' }, callbacks());
  return parseResponse<T>(response);
}

export async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  const response = await authedFetch(
    path,
    { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) },
    callbacks(),
  );
  return parseResponse<T>(response);
}

export async function apiPatch<T>(path: string, body?: unknown): Promise<T> {
  const response = await authedFetch(
    path,
    { method: 'PATCH', body: body === undefined ? undefined : JSON.stringify(body) },
    callbacks(),
  );
  return parseResponse<T>(response);
}

export async function apiPut<T>(path: string, body?: unknown): Promise<T> {
  const response = await authedFetch(
    path,
    { method: 'PUT', body: body === undefined ? undefined : JSON.stringify(body) },
    callbacks(),
  );
  return parseResponse<T>(response);
}
