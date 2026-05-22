import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

import { api } from "@/shared/api/client";
import {
  clearStoredSession,
  loadStoredSession,
  storeSession,
} from "@/shared/auth/session-storage";
import type { Session, User } from "@/shared/types/api";

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (input: { email: string; password: string }) => Promise<void>;
  register: (input: { email: string; password: string; full_name: string }) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => loadStoredSession());
  const validatedTokenRef = useRef<string | null>(null);

  const saveSession = useCallback((nextSession: Session) => {
    storeSession(nextSession);
    setSession(nextSession);
  }, []);

  const login = useCallback(
    async (input: { email: string; password: string }) => {
      saveSession(await api.login(input));
    },
    [saveSession],
  );

  const register = useCallback(
    async (input: { email: string; password: string; full_name: string }) => {
      saveSession(await api.register(input));
    },
    [saveSession],
  );

  const clearSession = useCallback(() => {
    clearStoredSession();
    setSession(null);
  }, []);

  const logout = useCallback(async () => {
    const token = session?.access_token;
    const refreshToken = session?.refresh_token;
    clearSession();
    if (token) {
      try {
        await api.logout(token);
      } catch {
        if (refreshToken) {
          try {
            const refreshed = await api.refreshSession(refreshToken);
            await api.logout(refreshed.access_token);
          } catch {
            // Local logout should still succeed if the server already rejected the session.
          }
        }
      }
    }
  }, [clearSession, session?.access_token, session?.refresh_token]);

  const accessToken = session?.access_token ?? null;
  const refreshToken = session?.refresh_token ?? null;

  const refreshSession = useCallback(async () => {
    if (!refreshToken) {
      clearSession();
      return;
    }

    try {
      saveSession(await api.refreshSession(refreshToken));
    } catch {
      clearSession();
    }
  }, [clearSession, refreshToken, saveSession]);

  useEffect(() => {
    if (!accessToken) {
      validatedTokenRef.current = null;
      return;
    }
    if (validatedTokenRef.current === accessToken) {
      return;
    }
    validatedTokenRef.current = accessToken;

    let cancelled = false;
    async function refreshUser() {
      try {
        const user = await api.currentUser(accessToken!);
        if (!cancelled) {
          setSession((current) => (current ? { ...current, user } : current));
        }
      } catch {
        if (!cancelled) {
          void refreshSession();
        }
      }
    }

    void refreshUser();

    return () => {
      cancelled = true;
    };
  }, [accessToken, refreshSession]);

  useEffect(() => {
    if (!session?.expires_at) {
      return;
    }

    const expiresAt = new Date(session.expires_at).getTime();
    const refreshInMs = Math.max(expiresAt - Date.now() - 60_000, 0);
    const timeout = window.setTimeout(() => {
      void refreshSession();
    }, refreshInMs);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [refreshSession, session?.expires_at]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      token: accessToken,
      isAuthenticated: Boolean(session?.access_token && session?.refresh_token),
      login,
      register,
      logout,
    }),
    [accessToken, login, logout, register, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return value;
}
