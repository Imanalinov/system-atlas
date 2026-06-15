// Отвечает за auth provider, access token и загрузку текущего пользователя.

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { configureHttpAuth } from '../../shared/api/http';
import { authApi } from './api';
import { AuthContext, type AuthContextValue } from './authContext';
import { isAuthSuccess } from './types';
import type { AuthSuccessResponse, CurrentUser, LoginPayload, RegisterPayload } from './types';

const ACCESS_TOKEN_KEY = 'system-atlas:access-token';

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [accessToken, setAccessTokenState] = useState(() => localStorage.getItem(ACCESS_TOKEN_KEY));
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  const setAccessToken = useCallback((token: string | null) => {
    setAccessTokenState(token);
    if (token) {
      localStorage.setItem(ACCESS_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
    }
  }, []);

  useEffect(() => {
    configureHttpAuth({
      getAccessToken: () => localStorage.getItem(ACCESS_TOKEN_KEY),
      setAccessToken,
      onUnauthorized: () => {
        setCurrentUser(null);
        navigate('/auth/login', { replace: true });
      },
    });
  }, [navigate, setAccessToken]);

  const loadMe = useCallback(async () => {
    const user = await authApi.me();
    setCurrentUser(user);
    return user;
  }, []);

  const setSession = useCallback(
    (response: AuthSuccessResponse) => {
      setAccessToken(response.accessToken);
      setCurrentUser(response.user);
    },
    [setAccessToken],
  );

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
  }, [navigate, setAccessToken]);

  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      // Восстанавливаем сессию по сохранённому токену только при старте приложения.
      const storedToken = localStorage.getItem(ACCESS_TOKEN_KEY);
      if (!storedToken) {
        setIsBootstrapping(false);
        return;
      }

      try {
        await loadMe();
      } catch {
        if (mounted) {
          setAccessToken(null);
          setCurrentUser(null);
        }
      } finally {
        if (mounted) setIsBootstrapping(false);
      }
    }

    bootstrap();
    return () => {
      mounted = false;
    };
  }, [loadMe, setAccessToken]);

  const value = useMemo<AuthContextValue>(
    () => ({
      accessToken,
      currentUser,
      isAuthenticated: Boolean(accessToken),
      isBootstrapping,
      setSession,
      login,
      register,
      loadMe,
      logout,
    }),
    [accessToken, currentUser, isBootstrapping, loadMe, login, logout, register, setSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
