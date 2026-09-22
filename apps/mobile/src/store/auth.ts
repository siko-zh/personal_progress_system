import { create } from 'zustand';

import {
  loginRequest,
  logoutRequest,
  refreshRequest,
  registerRequest,
  type TokenPair,
} from '@/api/auth';
import {
  deleteTokens,
  loadTokens,
  saveTokens,
  type StoredTokens,
} from '@/lib/token-storage';

export type AuthStatus = 'loading' | 'signedIn' | 'signedOut';

type AuthState = {
  status: AuthStatus;
  accessToken: string | null;
  refreshToken: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, timezone: string) => Promise<void>;
  signOut: () => Promise<void>;
  restore: () => Promise<void>;
  handleRefreshed: (tokens: TokenPair) => Promise<void>;
};

async function persist(tokens: TokenPair): Promise<StoredTokens> {
  const stored = { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
  await saveTokens(stored);
  return stored;
}

export const useAuth = create<AuthState>()((set, get) => ({
  status: 'loading',
  accessToken: null,
  refreshToken: null,

  signIn: async (email, password) => {
    const tokens = await loginRequest(email.trim(), password);
    const stored = await persist(tokens);
    set({ status: 'signedIn', ...stored });
  },

  signUp: async (email, password, timezone) => {
    await registerRequest({ email: email.trim(), password, timezone });
    await get().signIn(email, password);
  },

  signOut: async () => {
    const { refreshToken } = get();
    if (refreshToken) {
      try {
        await logoutRequest(refreshToken);
      } catch {
        // Logout is best-effort: local state is cleared regardless.
      }
    }
    await deleteTokens();
    set({ status: 'signedOut', accessToken: null, refreshToken: null });
  },

  restore: async () => {
    const stored = await loadTokens();
    if (stored) {
      set({ status: 'signedIn', ...stored });
    } else {
      set({ status: 'signedOut', accessToken: null, refreshToken: null });
    }
  },

  handleRefreshed: async (tokens) => {
    const stored = await persist(tokens);
    set({ status: 'signedIn', ...stored });
  },
}));

export async function refreshAccessToken(): Promise<string | null> {
  const { refreshToken, handleRefreshed, signOut } = useAuth.getState();
  if (!refreshToken) {
    return null;
  }
  try {
    const tokens = await refreshRequest(refreshToken);
    await handleRefreshed(tokens);
    return tokens.accessToken;
  } catch {
    await signOut();
    return null;
  }
}
