'use client';

import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import useSWR from 'swr';
import { api } from './api';
import type { Me, SessionInfo } from './types';

interface SessionCtx {
  session: SessionInfo | undefined;
  me: Me | null;
  loading: boolean;
  refresh: () => Promise<unknown>;
  setBalance: (cents: number) => void;
  login: (redirect?: string) => void;
  devLogin: (role: 'user' | 'admin') => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<SessionCtx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const { data, isLoading, mutate } = useSWR<SessionInfo>('/auth/session', (p: string) => api<SessionInfo>(p), {
    revalidateOnFocus: true,
  });

  const setBalance = useCallback(
    (cents: number) => {
      mutate((s) => (s?.user ? { ...s, user: { ...s.user, balanceCents: cents } } : s), { revalidate: false });
    },
    [mutate],
  );

  const login = useCallback((redirect?: string) => {
    const target = redirect ?? window.location.pathname + window.location.search;
    // full navigation: the API route redirects to steamcommunity.com
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/api/auth/steam/login?redirect=${encodeURIComponent(target)}`);
  }, []);

  const devLogin = useCallback(
    async (role: 'user' | 'admin') => {
      const next = await api<SessionInfo>('/auth/dev-login', { method: 'POST', body: { role } });
      await mutate(next, { revalidate: false });
    },
    [mutate],
  );

  const logout = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' });
    await mutate();
    // full reload drops all client caches of the previous user
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/');
  }, [mutate]);

  const value = useMemo<SessionCtx>(
    () => ({ session: data, me: data?.user ?? null, loading: isLoading, refresh: () => mutate(), setBalance, login, devLogin, logout }),
    [data, isLoading, mutate, setBalance, login, devLogin, logout],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSession outside SessionProvider');
  return ctx;
}
