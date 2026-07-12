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
