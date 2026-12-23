// Проверяет вход, подтверждение email и ротацию сессий с настоящей PostgreSQL.
import {
  createTestApp,
  TEST_PASSWORD,
  type TestApp,
  type TestUser,
} from './test-app';

describe('auth with PostgreSQL', () => {
  let testApp: TestApp;
  let user: TestUser;

  const login = () =>
    testApp
      .call('post', '/auth/login', undefined, {
        email: user.email,
        password: TEST_PASSWORD,
      })
      .expect(201);
  const refresh = (cookie: string) =>
    testApp.call('post', '/auth/refresh').set('Cookie', cookie);
  const cookieOf = (response: { headers: Record<string, unknown> }) =>
    (response.headers['set-cookie'] as string[])[0].split(';')[0];

  beforeAll(async () => {
    testApp = await createTestApp();
    user = await testApp.registerUser('user');
  });

  afterAll(() => testApp?.app.close());

  it('does not sign in a verified user by email and an arbitrary code', async () => {
    const response = await testApp
      .call('post', '/auth/confirm-email', undefined, {
        email: user.email,
        code: '000000',
      })
      .expect(400);

    expect(response.body).not.toHaveProperty('accessToken');
    expect(response.headers).not.toHaveProperty('set-cookie');
  });

  it('rotates a refresh token once and revokes the family on reuse', async () => {
    const first = cookieOf(await login());
    const rotated = await refresh(first).expect(201);
    const second = cookieOf(rotated);

    await refresh(first).expect(401);
    await refresh(second).expect(401);
  });
});
