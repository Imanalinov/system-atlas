// Проверяет бизнес-логику авторизации без HTTP слоя и базы данных.
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { EmailVerificationPurpose } from '../../generated/prisma/enums';
import { User } from '../../generated/prisma/client';
import { EmailSenderService } from '../core/email-sender/email-sender.service';
import { EmailVerificationCodesService } from '../core/email-verification-codes/email-verification-codes.service';
import { RefreshSessionsService } from '../core/refresh-sessions/refresh-sessions.service';
import { PublicUser } from '../core/users/types/user-public.type';
import { UsersService } from '../core/users/users.service';
import { AuthService } from './auth.service';
import { PasswordResetRepository } from './password-reset.repository';
import { RegistrationProvisioningRepository } from './registration-provisioning.repository';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));

const bcryptMock = bcrypt as jest.Mocked<typeof bcrypt>;

describe('AuthService', () => {
  const now = new Date('2026-06-07T00:00:00.000Z');
  const refreshTokenExpiresAt = new Date('2026-07-07T00:00:00.000Z');
  const verificationCodeExpiresAt = new Date('2026-06-07T00:30:00.000Z');
  const verificationCode = {
    code: '123456',
    expiresAt: verificationCodeExpiresAt,
  };

  let authService: AuthService;
  let emailSenderService: jest.Mocked<
    Pick<EmailSenderService, 'sendVerificationCode'>
  >;
  let usersService: jest.Mocked<
    Pick<
      UsersService,
      | 'findByEmail'
      | 'findById'
      | 'markEmailVerified'
      | 'updateLastSignedInAt'
      | 'toPublicUser'
    >
  >;
  let emailVerificationCodesService: jest.Mocked<
    Pick<
      EmailVerificationCodesService,
      'createForUser' | 'verifyForUser' | 'validateForUser'
    >
  >;
  let refreshSessionsService: jest.Mocked<
    Pick<RefreshSessionsService, 'createForUser' | 'rotate' | 'revoke'>
  >;
  let registrationProvisioningRepository: jest.Mocked<
    Pick<RegistrationProvisioningRepository, 'createUserWithPersonalWorkspace'>
  >;
  let passwordResetRepository: jest.Mocked<
    Pick<PasswordResetRepository, 'complete'>
  >;
  let jwtService: {
    sign: jest.Mock;
  };

  const buildUser = (overrides: Partial<User> = {}): User => ({
    id: 'user-id',
    email: 'user@example.com',
    name: 'User',
    passwordHash: 'password-hash',
    createdAt: now,
    updatedAt: now,
    lastSignedInAt: null,
    isEmailVerified: true,
    ...overrides,
  });

  beforeEach(() => {
    usersService = {
      findByEmail: jest.fn(),
      findById: jest.fn(),
      markEmailVerified: jest.fn(),
      updateLastSignedInAt: jest.fn(),
      toPublicUser: jest.fn((user: PublicUser) => {
        const { passwordHash: privatePasswordHash, ...publicUser } =
          user as User;
        void privatePasswordHash;

        return publicUser;
      }),
    };

    emailVerificationCodesService = {
      createForUser: jest.fn().mockResolvedValue(verificationCode),
      verifyForUser: jest.fn(),
      validateForUser: jest.fn(),
    };

    emailSenderService = {
      sendVerificationCode: jest.fn().mockResolvedValue(false),
    };

    refreshSessionsService = {
      createForUser: jest.fn(),
      rotate: jest.fn(),
      revoke: jest.fn(),
    };

    registrationProvisioningRepository = {
      createUserWithPersonalWorkspace: jest.fn(),
    };
    passwordResetRepository = {
      complete: jest.fn(),
    };

    jwtService = {
      sign: jest.fn(() => 'access-token'),
    };

    bcryptMock.hash.mockResolvedValue('hashed-secret' as never);
    bcryptMock.compare.mockResolvedValue(true as never);
    refreshSessionsService.createForUser.mockResolvedValue({
      refreshToken: 'refresh-token',
      refreshTokenExpiresAt,
    });
    // login/confirmEmail фиксируют момент входа и строят ответ по возвращённому пользователю.
    usersService.updateLastSignedInAt.mockResolvedValue(buildUser() as never);

    authService = new AuthService(
      usersService as unknown as UsersService,
      emailSenderService as unknown as EmailSenderService,
      emailVerificationCodesService as unknown as EmailVerificationCodesService,
      refreshSessionsService as unknown as RefreshSessionsService,
      jwtService as unknown as JwtService,
      registrationProvisioningRepository as unknown as RegistrationProvisioningRepository,
      passwordResetRepository as unknown as PasswordResetRepository,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('register creates user and account creation code', async () => {
    const user = buildUser({ isEmailVerified: false });

    usersService.findByEmail.mockResolvedValue(null);
    registrationProvisioningRepository.createUserWithPersonalWorkspace.mockResolvedValue(
      user,
    );

    await expect(
      authService.register({
        email: ' User@Example.com ',
        name: ' User ',
        password: 'password123',
        confirmPassword: 'password123',
      }),
    ).resolves.toEqual({
      status: 'verification_sent',
      message: 'We sent a confirmation code.',
      verificationCode,
    });

    expect(bcryptMock.hash).toHaveBeenCalledWith('password123', 12);
    expect(
      registrationProvisioningRepository.createUserWithPersonalWorkspace,
    ).toHaveBeenCalledWith({
      email: 'user@example.com',
      name: 'User',
      passwordHash: 'hashed-secret',
      workspaceName: "User's Workspace",
    });
    expect(emailVerificationCodesService.createForUser).toHaveBeenCalledWith({
      userId: user.id,
      purpose: EmailVerificationPurpose.ACCOUNT_CREATION,
    });
    expect(emailSenderService.sendVerificationCode).toHaveBeenCalledWith({
      email: user.email,
      code: verificationCode.code,
      expiresAt: verificationCode.expiresAt,
      purpose: EmailVerificationPurpose.ACCOUNT_CREATION,
    });
  });

  it('register omits plaintext code after SMTP delivery', async () => {
    const user = buildUser({ isEmailVerified: false });
    usersService.findByEmail.mockResolvedValue(null);
    registrationProvisioningRepository.createUserWithPersonalWorkspace.mockResolvedValue(
      user,
    );
    emailSenderService.sendVerificationCode.mockResolvedValue(true);

    await expect(
      authService.register({
        email: user.email,
        name: user.name,
        password: 'password123',
        confirmPassword: 'password123',
      }),
    ).resolves.toEqual({
      status: 'verification_sent',
      message: 'We sent a confirmation code.',
    });
  });

  it('register returns neutral response for existing email', async () => {
    usersService.findByEmail.mockResolvedValue(buildUser());

    await expect(
      authService.register({
        email: 'user@example.com',
        name: 'User',
        password: 'password123',
        confirmPassword: 'password123',
      }),
    ).resolves.toEqual({
      status: 'verification_sent',
      message: 'We sent a confirmation code.',
    });

    expect(
      registrationProvisioningRepository.createUserWithPersonalWorkspace,
    ).not.toHaveBeenCalled();
    expect(emailVerificationCodesService.createForUser).not.toHaveBeenCalled();
  });

  it('login returns email verification required for unverified user', async () => {
    const user = buildUser({ isEmailVerified: false });

    usersService.findByEmail.mockResolvedValue(user);

    await expect(
      authService.login({
        email: 'user@example.com',
        password: 'password123',
      }),
    ).resolves.toEqual({
      status: 'email_verification_required',
      message: 'We sent a confirmation code.',
      user: usersService.toPublicUser(user),
      verificationCode,
    });

    expect(refreshSessionsService.createForUser).not.toHaveBeenCalled();
    expect(emailVerificationCodesService.createForUser).toHaveBeenCalledWith({
      userId: user.id,
      purpose: EmailVerificationPurpose.ACCOUNT_CREATION,
    });
  });

  it('login returns auth response for verified user', async () => {
    const user = buildUser();

    usersService.findByEmail.mockResolvedValue(user);

    await expect(
      authService.login({
        email: 'user@example.com',
        password: 'password123',
      }),
    ).resolves.toEqual({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      refreshTokenExpiresAt,
      user: usersService.toPublicUser(user),
    });

    expect(jwtService.sign).toHaveBeenCalledWith({
      sub: user.id,
      email: user.email,
    });
    expect(refreshSessionsService.createForUser).toHaveBeenCalledWith(user.id);
    // Момент входа фиксируется при login, а не при чтении профиля.
    expect(usersService.updateLastSignedInAt).toHaveBeenCalledWith(user.id);
  });

  it('login rejects invalid password', async () => {
    usersService.findByEmail.mockResolvedValue(buildUser());
    bcryptMock.compare.mockResolvedValue(false as never);

    await expect(
      authService.login({
        email: 'user@example.com',
        password: 'wrong-password',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('login returns the same error for missing account and invalid password', async () => {
    usersService.findByEmail.mockResolvedValue(null);

    const missingAccountError = await authService
      .login({
        email: 'missing@example.com',
        password: 'password123',
      })
      .catch((error: unknown) => error);

    usersService.findByEmail.mockResolvedValue(buildUser());
    bcryptMock.compare.mockResolvedValue(false as never);

    const invalidPasswordError = await authService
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
    usersService.findByEmail.mockResolvedValue(null);
    bcryptMock.compare.mockResolvedValue(false as never);

    await expect(
      authService.login({
        email: 'missing@example.com',
        password: 'any-password',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(bcryptMock.compare).toHaveBeenCalledWith(
      'any-password',
      'hashed-secret',
    );
  });

  it('confirmEmail verifies code and marks user email verified', async () => {
    const user = buildUser({ isEmailVerified: false });
    const verifiedUser = buildUser({ isEmailVerified: true });

    usersService.findByEmail.mockResolvedValue(user);
    usersService.markEmailVerified.mockResolvedValue(verifiedUser);
    usersService.updateLastSignedInAt.mockResolvedValue(verifiedUser);
    emailVerificationCodesService.verifyForUser.mockResolvedValue(true);

    await expect(
      authService.confirmEmail({
        email: 'user@example.com',
        code: '123456',
      }),
    ).resolves.toMatchObject({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      user: usersService.toPublicUser(verifiedUser),
    });

    expect(emailVerificationCodesService.verifyForUser).toHaveBeenCalledWith({
      userId: user.id,
      purpose: EmailVerificationPurpose.ACCOUNT_CREATION,
      code: '123456',
    });
    expect(usersService.markEmailVerified).toHaveBeenCalledWith(user.id);
  });

  it('confirmEmail rejects invalid code', async () => {
    usersService.findByEmail.mockResolvedValue(
      buildUser({ isEmailVerified: false }),
    );
    emailVerificationCodesService.verifyForUser.mockResolvedValue(false);

    await expect(
      authService.confirmEmail({
        email: 'user@example.com',
        code: '000000',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('confirmEmail never signs in an already verified user', async () => {
    usersService.findByEmail.mockResolvedValue(
      buildUser({ isEmailVerified: true }),
    );
    // Даже формально верный код не превращает confirm-email в беспарольный вход.
    emailVerificationCodesService.verifyForUser.mockResolvedValue(true);

    const verifiedUserError = await authService
      .confirmEmail({
        email: 'user@example.com',
        code: '000000',
      })
      .catch((error: unknown) => error);

    usersService.findByEmail.mockResolvedValue(null);
    const missingAccountError = await authService
      .confirmEmail({
        email: 'missing@example.com',
        code: '000000',
      })
      .catch((error: unknown) => error);

    expect(verifiedUserError).toBeInstanceOf(BadRequestException);
    expect((verifiedUserError as Error).message).toBe(
      (missingAccountError as Error).message,
    );
    expect(refreshSessionsService.createForUser).not.toHaveBeenCalled();
    expect(jwtService.sign).not.toHaveBeenCalled();
  });

  it('requestPasswordReset creates password reset code for existing user', async () => {
    const user = buildUser();

    usersService.findByEmail.mockResolvedValue(user);

    await expect(
      authService.requestPasswordReset({
        email: 'user@example.com',
      }),
    ).resolves.toEqual({
      status: 'password_reset_code_sent',
      message: 'If the account exists, we sent a password reset code.',
      verificationCode,
    });

    expect(emailVerificationCodesService.createForUser).toHaveBeenCalledWith({
      userId: user.id,
      purpose: EmailVerificationPurpose.PASSWORD_RESET,
      ttlMinutes: 15,
    });
    expect(emailSenderService.sendVerificationCode).toHaveBeenCalledWith({
      email: user.email,
      code: verificationCode.code,
      expiresAt: verificationCode.expiresAt,
      purpose: EmailVerificationPurpose.PASSWORD_RESET,
    });
  });

  it('requestPasswordReset returns the same response for a missing account', async () => {
    usersService.findByEmail.mockResolvedValue(null);

    await expect(
      authService.requestPasswordReset({
        email: 'missing@example.com',
      }),
    ).resolves.toEqual({
      status: 'password_reset_code_sent',
      message: 'If the account exists, we sent a password reset code.',
    });

    expect(emailVerificationCodesService.createForUser).not.toHaveBeenCalled();
  });

  it('resetPassword updates password and revokes refresh sessions', async () => {
    const user = buildUser();

    usersService.findByEmail.mockResolvedValue(user);
    emailVerificationCodesService.validateForUser.mockResolvedValue({
      id: 'verification-code-id',
    });
    passwordResetRepository.complete.mockResolvedValue(true);

    await expect(
      authService.resetPassword({
        email: 'user@example.com',
        code: '123456',
        password: 'newPassword123',
        confirmPassword: 'newPassword123',
      }),
    ).resolves.toEqual({
      status: 'password_reset_completed',
      message: 'Password updated.',
    });

    expect(emailVerificationCodesService.validateForUser).toHaveBeenCalledWith({
      userId: user.id,
      purpose: EmailVerificationPurpose.PASSWORD_RESET,
      code: '123456',
    });
    expect(passwordResetRepository.complete).toHaveBeenCalledWith({
      verificationCodeId: 'verification-code-id',
      userId: user.id,
      passwordHash: 'hashed-secret',
      now: expect.any(Date),
    });
  });

  it('refresh rotates refresh session and returns auth response', async () => {
    const user = buildUser();

    refreshSessionsService.rotate.mockResolvedValue({
      user,
      refreshToken: 'next-refresh-token',
      refreshTokenExpiresAt,
    });

    await expect(authService.refresh('refresh-token')).resolves.toEqual({
      accessToken: 'access-token',
      refreshToken: 'next-refresh-token',
      refreshTokenExpiresAt,
      user: usersService.toPublicUser(user),
    });

    expect(refreshSessionsService.rotate).toHaveBeenCalledWith('refresh-token');
    expect(refreshSessionsService.createForUser).not.toHaveBeenCalled();
  });

  it('logout revokes refresh session', async () => {
    await authService.logout('refresh-token');

    expect(refreshSessionsService.revoke).toHaveBeenCalledWith('refresh-token');
  });
});
