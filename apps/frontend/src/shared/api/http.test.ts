// Проверяет разделение гостевого auth bootstrap и редиректа после 401 защищённого запроса.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, configureHttpAuth, refreshAccessToken } from './http';

const unauthorizedResponse = () =>
  new Response(JSON.stringify({ message: 'Unauthorized' }), {
    status: 401,
    headers: { 'Content-Type': 'application/json' },
  });

describe('HTTP auth runtime', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    configureHttpAuth({
      getAccessToken: () => null,
      setAccessToken: () => undefined,
      onUnauthorized: () => undefined,
    });
  });

  it('does not redirect when guest session bootstrap has no refresh cookie', async () => {
    const onUnauthorized = vi.fn();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(unauthorizedResponse()));
    configureHttpAuth({
      getAccessToken: () => null,
      setAccessToken: () => undefined,
      onUnauthorized,
    });

    await expect(refreshAccessToken()).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('never refreshes the shared session from two tabs at the same time', async () => {
    let queue: Promise<unknown> = Promise.resolve();
    const request = vi.fn((_name: string, callback: () => Promise<unknown>) => {
      const result = queue.then(callback);
      queue = result.catch(() => undefined);
      return result;
    });
    let active = 0;
    let maxActive = 0;
    const fetchMock = vi.fn(async () => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;
      return new Response(JSON.stringify({ accessToken: 'fresh-token' }));
    });
    vi.stubGlobal('navigator', { locks: { request } });
    vi.stubGlobal('fetch', fetchMock);
    // Отдельный экземпляр модуля — это отдельная вкладка со своим состоянием.
    vi.resetModules();
    const secondTab = await import('./http');

    await expect(
      Promise.all([refreshAccessToken(), secondTab.refreshAccessToken()]),
    ).resolves.toEqual(['fresh-token', 'fresh-token']);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(maxActive).toBe(1);
  });

  it('redirects after refresh fails for a protected API request', async () => {
    const onUnauthorized = vi.fn();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(unauthorizedResponse()));
    configureHttpAuth({
      getAccessToken: () => 'expired-token',
      setAccessToken: () => undefined,
      onUnauthorized,
    });

    await expect(apiRequest('/protected')).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });
});
