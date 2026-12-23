// Проверяет запрос кода и смену пароля без HTTP слоя и базы данных.
import * as bcrypt from 'bcrypt';
import { EmailVerificationPurpose } from '../../generated/prisma/enums';
import {
  buildUser,
  createAuthServices,
  verificationCode,
} from './testing/auth-services.fixture';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));

const bcryptMock = bcrypt as jest.Mocked<typeof bcrypt>;

describe('PasswordResetService', () => {
  let services: ReturnType<typeof createAuthServices>;

  beforeEach(() => {
    jest.clearAllMocks();
    bcryptMock.hash.mockResolvedValue('hashed-secret' as never);
    bcryptMock.compare.mockResolvedValue(true as never);
    services = createAuthServices();
  });

  it('requestPasswordReset creates password reset code for existing user', async () => {
    const user = buildUser();

    services.usersService.findByEmail.mockResolvedValue(user);

    await expect(
      services.passwordResetService.requestPasswordReset({
        email: 'user@example.com',
      }),
    ).resolves.toEqual({
      status: 'password_reset_code_sent',
      message: 'If the account exists, we sent a password reset code.',
      verificationCode,
    });

    expect(
      services.emailVerificationCodesService.createForUser,
    ).toHaveBeenCalledWith({
      userId: user.id,
      purpose: EmailVerificationPurpose.PASSWORD_RESET,
      ttlMinutes: 15,
    });
    expect(
      services.emailSenderService.sendVerificationCode,
    ).toHaveBeenCalledWith({
      email: user.email,
      code: verificationCode.code,
      expiresAt: verificationCode.expiresAt,
      purpose: EmailVerificationPurpose.PASSWORD_RESET,
    });
  });

  it('requestPasswordReset returns the same response for a missing account', async () => {
    services.usersService.findByEmail.mockResolvedValue(null);

    await expect(
      services.passwordResetService.requestPasswordReset({
        email: 'missing@example.com',
      }),
    ).resolves.toEqual({
      status: 'password_reset_code_sent',
      message: 'If the account exists, we sent a password reset code.',
    });

    expect(
      services.emailVerificationCodesService.createForUser,
    ).not.toHaveBeenCalled();
  });

  it('resetPassword updates password and revokes refresh sessions', async () => {
    const user = buildUser();

    services.usersService.findByEmail.mockResolvedValue(user);
    services.emailVerificationCodesService.validateForUser.mockResolvedValue({
      id: 'verification-code-id',
    });
    services.passwordResetRepository.complete.mockResolvedValue(true);

    await expect(
      services.passwordResetService.resetPassword({
        email: 'user@example.com',
        code: '123456',
        password: 'newPassword123',
        confirmPassword: 'newPassword123',
      }),
    ).resolves.toEqual({
      status: 'password_reset_completed',
      message: 'Password updated.',
    });

    expect(
      services.emailVerificationCodesService.validateForUser,
    ).toHaveBeenCalledWith({
      userId: user.id,
      purpose: EmailVerificationPurpose.PASSWORD_RESET,
      code: '123456',
    });
    expect(services.passwordResetRepository.complete).toHaveBeenCalledWith({
      verificationCodeId: 'verification-code-id',
      userId: user.id,
      passwordHash: 'hashed-secret',
      now: expect.any(Date),
    });
  });
});
