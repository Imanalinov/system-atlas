// Проверяет HTTP security contract auth: cookie flags и endpoint throttling.
import { ConfigService } from '@nestjs/config';
import {
  THROTTLER_LIMIT,
  THROTTLER_TTL,
} from '@nestjs/throttler/dist/throttler.constants';
import { Response } from 'express';
import {
  EnvironmentVariables,
  NodeEnvironment,
} from '../config/env.validation';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasswordResetService } from './password-reset.service';
import { RegistrationService } from './registration.service';

describe('AuthController security contract', () => {
  const refreshTokenExpiresAt = new Date(Date.now() + 60_000);

  const createController = (environment: NodeEnvironment) => {
    const authService = {
      login: jest.fn().mockResolvedValue({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        refreshTokenExpiresAt,
        user: { id: 'user-id' },
      }),
    };
    const configService = {
      get: jest.fn().mockReturnValue(environment),
    };

    return new AuthController(
      authService as unknown as AuthService,
      {} as RegistrationService,
      {} as PasswordResetService,
      configService as unknown as ConfigService<EnvironmentVariables, true>,
    );
  };

  it.each([
    [NodeEnvironment.Production, true],
    [NodeEnvironment.Development, false],
  ])(
    'sets bounded httpOnly SameSite cookie in %s (secure=%s)',
    async (environment, secure) => {
      const controller = createController(environment);
      const response = { cookie: jest.fn() } as unknown as Response;

      await controller.login(
        { email: 'user@example.com', password: 'password123' },
        response,
      );

      expect(response.cookie).toHaveBeenCalledWith(
        'refreshToken',
        'refresh-token',
        expect.objectContaining({
          httpOnly: true,
          secure,
          sameSite: 'lax',
          path: '/api/v1/auth',
          maxAge: expect.any(Number),
        }),
      );
    },
  );

  it.each([
    ['register', 3],
    ['login', 5],
    ['confirmEmail', 5],
    ['resendConfirmationCode', 3],
    ['requestPasswordReset', 3],
    ['resetPassword', 5],
    ['refresh', 20],
    ['logout', 20],
  ] as const)('%s has an explicit one-minute rate limit', (method, limit) => {
    const handler = AuthController.prototype[method];

    expect(Reflect.getMetadata(`${THROTTLER_LIMIT}default`, handler)).toBe(
      limit,
    );
    expect(Reflect.getMetadata(`${THROTTLER_TTL}default`, handler)).toBe(
      60_000,
    );
  });
});
