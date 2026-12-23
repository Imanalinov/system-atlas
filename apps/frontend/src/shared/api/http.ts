// Отвечает за HTTP-запросы к backend REST API System Atlas.

import { ApiError } from './errors';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

type RequestOptions = {
  method?: HttpMethod;
  body?: unknown;
  skipAuth?: boolean;
  skipRefresh?: boolean;
};

type AuthRuntime = {
  getAccessToken: () => string | null;
  setAccessToken: (token: string | null) => void;
  onUnauthorized: () => void;
};

type RefreshResponse = {
  accessToken: string;
};

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ?? '';
export const API_BASE_URL = rawBaseUrl.endsWith('/api/v1')
  ? rawBaseUrl
  : `${rawBaseUrl}/api/v1`;

let authRuntime: AuthRuntime = {
  getAccessToken: () => null,
  setAccessToken: () => undefined,
  onUnauthorized: () => undefined,
};
let refreshPromise: Promise<string> | null = null;

export const configureHttpAuth = (runtime: AuthRuntime) => {
  authRuntime = runtime;
};

const parseResponse = async <T>(response: Response): Promise<T> => {
  if (response.status === 204) return undefined as T;

  const text = await response.text();
  if (!text) return undefined as T;

  try {
    return JSON.parse(text) as T;
  } catch {
    return text as T;
  }
};

const buildHeaders = (skipAuth?: boolean) => {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  const token = authRuntime.getAccessToken();

  if (!skipAuth && token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  return headers;
};

const REFRESH_LOCK_NAME = 'system-atlas:refresh-session';

// Refresh cookie общая для всех вкладок и одноразовая: два параллельных обновления сервер
// считает кражей токена и отзывает сессию. Web Lock выстраивает вкладки в очередь, и каждая
// следующая уходит уже с новой cookie. Без secure context API недоступен — запрос идёт сразу.
const withRefreshLock = async <T>(request: () => Promise<T>): Promise<T> => {
  const locks = globalThis.navigator?.locks;
  return locks ? await locks.request(REFRESH_LOCK_NAME, request) : request();
};

const requestAccessTokenRefresh = async () => {
  const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
  });

  if (!response.ok) {
    authRuntime.setAccessToken(null);
    throw new ApiError(response.status, 'Unauthorized');
  }

  const data = await parseResponse<RefreshResponse>(response);
  authRuntime.setAccessToken(data.accessToken);
  return data.accessToken;
};

export const refreshAccessToken = () => {
  if (!refreshPromise) {
    refreshPromise = withRefreshLock(requestAccessTokenRefresh).finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
};

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    credentials: 'include',
    headers: buildHeaders(options.skipAuth),
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  if (response.status === 401 && !options.skipAuth && !options.skipRefresh) {
    try {
      await refreshAccessToken();
    } catch (error) {
      authRuntime.onUnauthorized();
      throw error;
    }
    return apiRequest<T>(path, { ...options, skipRefresh: true });
  }

  if (!response.ok) {
    const details = await parseResponse<unknown>(response).catch(
      () => undefined,
    );
    const message =
      typeof details === 'object' && details && 'message' in details
        ? String((details as { message: unknown }).message)
        : `API request failed: ${response.status}`;
    throw new ApiError(response.status, message, details);
  }

  return parseResponse<T>(response);
}
