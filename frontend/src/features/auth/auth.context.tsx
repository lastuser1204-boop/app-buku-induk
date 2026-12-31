import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { getMe, getSetupStatus, postLogout } from '../../api/auth.api';
import type { AuthUser } from './auth.types';

export const QUERY_KEYS = {
  setupStatus: ['setup-status'] as const,
  me: ['auth-me'] as const,
};

interface AuthContextValue {
  adminAwalDibuat: boolean | null;
  setupLoading: boolean;
  setupError: unknown;
  user: AuthUser | null;
  authLoading: boolean;
  loginNotice: string | null;
  setLoginNotice: (msg: string | null) => void;
  markSetupComplete: (notice?: string) => void;
  refetchSetup: () => Promise<void>;
  setAuthUser: (user: AuthUser | null) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [loginNotice, setLoginNotice] = useState<string | null>(null);

  const setupQuery = useQuery({
    queryKey: QUERY_KEYS.setupStatus,
    queryFn: getSetupStatus,
    retry: false,
    staleTime: 0,
  });

  const adminAwalDibuat = setupQuery.data ? setupQuery.data.admin_awal_dibuat : null;

  const meQuery = useQuery({
    queryKey: QUERY_KEYS.me,
    queryFn: async (): Promise<AuthUser | null> => {
      try {
        return await getMe();
      } catch (err) {
        if (axios.isAxiosError(err) && err.response?.status === 401) {
          return null;
        }
        throw err;
      }
    },
    enabled: adminAwalDibuat === true,
    retry: false,
    staleTime: 60_000,
  });

  const refetchSetup = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.setupStatus });
  }, [queryClient]);

  const markSetupComplete = useCallback(
    (notice?: string) => {
      if (notice) {
        setLoginNotice(notice);
      }
      queryClient.setQueryData(QUERY_KEYS.me, null);
      queryClient.setQueryData(QUERY_KEYS.setupStatus, { admin_awal_dibuat: true });
    },
    [queryClient],
  );

  const setAuthUser = useCallback(
    (user: AuthUser | null) => {
      queryClient.setQueryData(QUERY_KEYS.me, user);
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await postLogout();
    } finally {
      queryClient.setQueryData(QUERY_KEYS.me, null);
      queryClient.removeQueries({
        predicate: (q) =>
          q.queryKey[0] !== QUERY_KEYS.setupStatus[0] && q.queryKey[0] !== QUERY_KEYS.me[0],
      });
    }
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      adminAwalDibuat,
      setupLoading: setupQuery.isLoading,
      setupError: setupQuery.error,
      user: adminAwalDibuat === true ? (meQuery.data ?? null) : null,
      authLoading: adminAwalDibuat === true && meQuery.isLoading,
      loginNotice,
      setLoginNotice,
      markSetupComplete,
      refetchSetup,
      setAuthUser,
      logout,
    }),
    [
      adminAwalDibuat,
      setupQuery.isLoading,
      setupQuery.error,
      meQuery.data,
      meQuery.isLoading,
      loginNotice,
      markSetupComplete,
      refetchSetup,
      setAuthUser,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
