// Собирает сервисы авторизации на mock-зависимостях для unit-тестов без HTTP слоя и базы данных.
import { JwtService } from '@nestjs/jwt';
import { User } from '../../../generated/prisma/client';
import { EmailSenderService } from '../../core/email-sender/email-sender.service';
import { EmailVerificationCodesService } from '../../core/email-verification-codes/email-verification-codes.service';
import { RefreshSessionsService } from '../../core/refresh-sessions/refresh-sessions.service';
import { PublicUser } from '../../core/users/types/user-public.type';
import { UsersService } from '../../core/users/users.service';
import { AuthTokensService } from '../auth-tokens.service';
import { AuthService } from '../auth.service';
import { PasswordResetRepository } from '../password-reset.repository';
import { PasswordResetService } from '../password-reset.service';
import { RegistrationProvisioningRepository } from '../registration-provisioning.repository';
import { RegistrationService } from '../registration.service';
import { VerificationCodeSenderService } from '../verification-code-sender.service';

const now = new Date('2026-06-07T00:00:00.000Z');
export const refreshTokenExpiresAt = new Date('2026-07-07T00:00:00.000Z');
export const verificationCodeExpiresAt = new Date('2026-06-07T00:30:00.000Z');
export const verificationCode = {
  code: '123456',
  expiresAt: verificationCodeExpiresAt,
};

export const buildUser = (overrides: Partial<User> = {}): User => ({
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

export const createAuthServices = () => {
  const usersService: jest.Mocked<
    Pick<
      UsersService,
      | 'findByEmail'
      | 'findById'
      | 'markEmailVerified'
      | 'updateLastSignedInAt'
      | 'toPublicUser'
    >
  > = {
    findByEmail: jest.fn(),
    findById: jest.fn(),
    markEmailVerified: jest.fn(),
    updateLastSignedInAt: jest.fn(),
    toPublicUser: jest.fn((user: PublicUser) => {
      const { passwordHash: privatePasswordHash, ...publicUser } = user as User;
      void privatePasswordHash;

      return publicUser;
    }),
  };

  const emailVerificationCodesService: jest.Mocked<
    Pick<
      EmailVerificationCodesService,
      'createForUser' | 'verifyForUser' | 'validateForUser'
    >
  > = {
    createForUser: jest.fn().mockResolvedValue(verificationCode),
    verifyForUser: jest.fn(),
    validateForUser: jest.fn(),
  };

  const emailSenderService: jest.Mocked<
    Pick<EmailSenderService, 'sendVerificationCode'>
  > = {
    sendVerificationCode: jest.fn().mockResolvedValue(false),
  };

  const refreshSessionsService: jest.Mocked<
    Pick<RefreshSessionsService, 'createForUser' | 'rotate' | 'revoke'>
  > = {
    createForUser: jest.fn(),
    rotate: jest.fn(),
    revoke: jest.fn(),
  };

  const registrationProvisioningRepository: jest.Mocked<
    Pick<RegistrationProvisioningRepository, 'createUserWithPersonalWorkspace'>
  > = {
    createUserWithPersonalWorkspace: jest.fn(),
  };
  const passwordResetRepository: jest.Mocked<
    Pick<PasswordResetRepository, 'complete'>
  > = {
    complete: jest.fn(),
  };

  const jwtService: {
    sign: jest.Mock;
  } = {
    sign: jest.fn(() => 'access-token'),
  };

  refreshSessionsService.createForUser.mockResolvedValue({
    refreshToken: 'refresh-token',
    refreshTokenExpiresAt,
  });
  // login/confirmEmail фиксируют момент входа и строят ответ по возвращённому пользователю.
  usersService.updateLastSignedInAt.mockResolvedValue(buildUser() as never);

  const authTokensService = new AuthTokensService(
    usersService as unknown as UsersService,
    refreshSessionsService as unknown as RefreshSessionsService,
    jwtService as unknown as JwtService,
  );
  const verificationCodeSenderService = new VerificationCodeSenderService(
    emailVerificationCodesService as unknown as EmailVerificationCodesService,
    emailSenderService as unknown as EmailSenderService,
  );

  return {
    authService: new AuthService(
      usersService as unknown as UsersService,
      refreshSessionsService as unknown as RefreshSessionsService,
      verificationCodeSenderService,
      authTokensService,
    ),
    registrationService: new RegistrationService(
      usersService as unknown as UsersService,
      emailVerificationCodesService as unknown as EmailVerificationCodesService,
      registrationProvisioningRepository as unknown as RegistrationProvisioningRepository,
      verificationCodeSenderService,
      authTokensService,
    ),
    passwordResetService: new PasswordResetService(
      usersService as unknown as UsersService,
      emailVerificationCodesService as unknown as EmailVerificationCodesService,
      passwordResetRepository as unknown as PasswordResetRepository,
      verificationCodeSenderService,
    ),
    usersService,
    emailVerificationCodesService,
    emailSenderService,
    refreshSessionsService,
    registrationProvisioningRepository,
    passwordResetRepository,
    jwtService,
  };
};
