// Проверяет вход, продление и завершение сессии без HTTP слоя и базы данных.
import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { EmailVerificationPurpose } from '../../generated/prisma/enums';
import {
  buildUser,
  createAuthServices,
  refreshTokenExpiresAt,
  verificationCode,
} from './testing/auth-services.fixture';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));

const bcryptMock = bcrypt as jest.Mocked<typeof bcrypt>;

describe('AuthService', () => {
  let services: ReturnType<typeof createAuthServices>;

  beforeEach(() => {
    jest.clearAllMocks();
    bcryptMock.hash.mockResolvedValue('hashed-secret' as never);
    bcryptMock.compare.mockResolvedValue(true as never);
    services = createAuthServices();
  });

  it('login returns email verification required for unverified user', async () => {
    const user = buildUser({ isEmailVerified: false });

    services.usersService.findByEmail.mockResolvedValue(user);

    await expect(
      services.authService.login({
        email: 'user@example.com',
        password: 'password123',
      }),
    ).resolves.toEqual({
      status: 'email_verification_required',
      message: 'We sent a confirmation code.',
      user: services.usersService.toPublicUser(user),
      verificationCode,
    });

    expect(
      services.refreshSessionsService.createForUser,
    ).not.toHaveBeenCalled();
    expect(
      services.emailVerificationCodesService.createForUser,
    ).toHaveBeenCalledWith({
      userId: user.id,
      purpose: EmailVerificationPurpose.ACCOUNT_CREATION,
    });
  });

  it('login returns auth response for verified user', async () => {
    const user = buildUser();

    services.usersService.findByEmail.mockResolvedValue(user);

    await expect(
      services.authService.login({
        email: 'user@example.com',
        password: 'password123',
      }),
    ).resolves.toEqual({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      refreshTokenExpiresAt,
      user: services.usersService.toPublicUser(user),
    });

    expect(services.jwtService.sign).toHaveBeenCalledWith({
      sub: user.id,
      email: user.email,
    });
    expect(services.refreshSessionsService.createForUser).toHaveBeenCalledWith(
      user.id,
    );
    // Момент входа фиксируется при login, а не при чтении профиля.
    expect(services.usersService.updateLastSignedInAt).toHaveBeenCalledWith(
      user.id,
    );
  });

  it('login rejects invalid password', async () => {
    services.usersService.findByEmail.mockResolvedValue(buildUser());
    bcryptMock.compare.mockResolvedValue(false as never);

    await expect(
      services.authService.login({
        email: 'user@example.com',
        password: 'wrong-password',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('login returns the same error for missing account and invalid password', async () => {
    services.usersService.findByEmail.mockResolvedValue(null);

    const missingAccountError = await services.authService
      .login({
        email: 'missing@example.com',
        password: 'password123',
      })
      .catch((error: unknown) => error);

    services.usersService.findByEmail.mockResolvedValue(buildUser());
    bcryptMock.compare.mockResolvedValue(false as never);

    const invalidPasswordError = await services.authService
      .login({
        email: 'user@example.com',
        password: 'wrong-password',
      })
      .catch((error: unknown) => error);

    expect(missingAccountError).toBeInstanceOf(UnauthorizedException);
    expect(invalidPasswordError).toBeInstanceOf(UnauthorizedException);
    expect((missingAccountError as Error).message).toBe(
      (invalidPasswordError as Error).message,
    );
  });

  it('login compares a password even when the account does not exist', async () => {
    services.usersService.findByEmail.mockResolvedValue(null);
    bcryptMock.compare.mockResolvedValue(false as never);

    await expect(
      services.authService.login({
        email: 'missing@example.com',
        password: 'any-password',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(bcryptMock.compare).toHaveBeenCalledWith(
      'any-password',
      'hashed-secret',
    );
  });

  it('refresh rotates refresh session and returns auth response', async () => {
    const user = buildUser();

    services.refreshSessionsService.rotate.mockResolvedValue({
      user,
      refreshToken: 'next-refresh-token',
      refreshTokenExpiresAt,
    });

    await expect(
      services.authService.refresh('refresh-token'),
    ).resolves.toEqual({
      accessToken: 'access-token',
      refreshToken: 'next-refresh-token',
      refreshTokenExpiresAt,
      user: services.usersService.toPublicUser(user),
    });

    expect(services.refreshSessionsService.rotate).toHaveBeenCalledWith(
      'refresh-token',
    );
    expect(
      services.refreshSessionsService.createForUser,
    ).not.toHaveBeenCalled();
  });

  it('logout revokes refresh session', async () => {
    await services.authService.logout('refresh-token');

    expect(services.refreshSessionsService.revoke).toHaveBeenCalledWith(
      'refresh-token',
    );
  });
});
