// Отвечает за auth provider, восстановление cookie-сессии и загрузку текущего пользователя.

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { configureHttpAuth, refreshAccessToken } from '@/shared/api/http';
import { authApi } from './api';
import { AuthContext, type AuthContextValue } from './authContext';
import {
  clearLegacyStoredAccessToken,
  getAccessToken,
  setAccessToken,
} from './token-runtime';
import { isAuthSuccess } from './types';
import type {
  AuthSuccessResponse,
  CurrentUser,
  LoginPayload,
  RegisterPayload,
} from './types';

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const bootstrapPromiseRef = useRef<Promise<CurrentUser> | null>(null);

  useEffect(() => {
    configureHttpAuth({
      getAccessToken,
      setAccessToken,
      onUnauthorized: () => {
        setAccessToken(null);
        setCurrentUser(null);
        navigate('/auth/login', { replace: true });
      },
    });
  }, [navigate]);

  const loadMe = useCallback(async () => {
    const user = await authApi.me();
    setCurrentUser(user);
    return user;
  }, []);

  const setSession = useCallback((response: AuthSuccessResponse) => {
    setAccessToken(response.accessToken);
    setCurrentUser(response.user);
  }, []);

  const login = useCallback(
    async (payload: LoginPayload) => {
      const response = await authApi.login(payload);
      if (isAuthSuccess(response)) {
        setSession(response);
      }
      return response;
    },
    [setSession],
  );

  const register = useCallback(
    async (payload: RegisterPayload) => authApi.register(payload),
    [],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setAccessToken(null);
      setCurrentUser(null);
      navigate('/auth/login', { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      clearLegacyStoredAccessToken();

      try {
        bootstrapPromiseRef.current ??= refreshAccessToken().then(() =>
          authApi.me(),
        );
        const user = await bootstrapPromiseRef.current;
        if (mounted) {
          setCurrentUser(user);
        }
      } catch {
        if (mounted) {
          setAccessToken(null);
          setCurrentUser(null);
        }
      } finally {
        if (mounted) setIsBootstrapping(false);
      }
    }

    void bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      currentUser,
      isAuthenticated: Boolean(currentUser),
      isBootstrapping,
      setSession,
      login,
      register,
      loadMe,
      logout,
    }),
    [currentUser, isBootstrapping, loadMe, login, logout, register, setSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
