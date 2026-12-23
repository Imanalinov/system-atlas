// Проверяет регистрацию и подтверждение email без HTTP слоя и базы данных.
import { BadRequestException } from '@nestjs/common';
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

describe('RegistrationService', () => {
  let services: ReturnType<typeof createAuthServices>;

  beforeEach(() => {
    jest.clearAllMocks();
    bcryptMock.hash.mockResolvedValue('hashed-secret' as never);
    bcryptMock.compare.mockResolvedValue(true as never);
    services = createAuthServices();
  });

  it('register creates user and account creation code', async () => {
    const user = buildUser({ isEmailVerified: false });

    services.usersService.findByEmail.mockResolvedValue(null);
    services.registrationProvisioningRepository.createUserWithPersonalWorkspace.mockResolvedValue(
      user,
    );

    await expect(
      services.registrationService.register({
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
      services.registrationProvisioningRepository
        .createUserWithPersonalWorkspace,
    ).toHaveBeenCalledWith({
      email: 'user@example.com',
      name: 'User',
      passwordHash: 'hashed-secret',
      workspaceName: "User's Workspace",
    });
    expect(
      services.emailVerificationCodesService.createForUser,
    ).toHaveBeenCalledWith({
      userId: user.id,
      purpose: EmailVerificationPurpose.ACCOUNT_CREATION,
    });
    expect(
      services.emailSenderService.sendVerificationCode,
    ).toHaveBeenCalledWith({
      email: user.email,
      code: verificationCode.code,
      expiresAt: verificationCode.expiresAt,
      purpose: EmailVerificationPurpose.ACCOUNT_CREATION,
    });
  });

  it('register omits plaintext code after SMTP delivery', async () => {
    const user = buildUser({ isEmailVerified: false });
    services.usersService.findByEmail.mockResolvedValue(null);
    services.registrationProvisioningRepository.createUserWithPersonalWorkspace.mockResolvedValue(
      user,
    );
    services.emailSenderService.sendVerificationCode.mockResolvedValue(true);

    await expect(
      services.registrationService.register({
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
    services.usersService.findByEmail.mockResolvedValue(buildUser());

    await expect(
      services.registrationService.register({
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
      services.registrationProvisioningRepository
        .createUserWithPersonalWorkspace,
    ).not.toHaveBeenCalled();
    expect(
      services.emailVerificationCodesService.createForUser,
    ).not.toHaveBeenCalled();
  });

  it('confirmEmail verifies code and marks user email verified', async () => {
    const user = buildUser({ isEmailVerified: false });
    const verifiedUser = buildUser({ isEmailVerified: true });

    services.usersService.findByEmail.mockResolvedValue(user);
    services.usersService.markEmailVerified.mockResolvedValue(verifiedUser);
    services.usersService.updateLastSignedInAt.mockResolvedValue(verifiedUser);
    services.emailVerificationCodesService.verifyForUser.mockResolvedValue(
      true,
    );

    await expect(
      services.registrationService.confirmEmail({
        email: 'user@example.com',
        code: '123456',
      }),
    ).resolves.toMatchObject({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      user: services.usersService.toPublicUser(verifiedUser),
    });

    expect(
      services.emailVerificationCodesService.verifyForUser,
    ).toHaveBeenCalledWith({
      userId: user.id,
      purpose: EmailVerificationPurpose.ACCOUNT_CREATION,
      code: '123456',
    });
    expect(services.usersService.markEmailVerified).toHaveBeenCalledWith(
      user.id,
    );
  });

  it('confirmEmail rejects invalid code', async () => {
    services.usersService.findByEmail.mockResolvedValue(
      buildUser({ isEmailVerified: false }),
    );
    services.emailVerificationCodesService.verifyForUser.mockResolvedValue(
      false,
    );

    await expect(
      services.registrationService.confirmEmail({
        email: 'user@example.com',
        code: '000000',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('confirmEmail never signs in an already verified user', async () => {
    services.usersService.findByEmail.mockResolvedValue(
      buildUser({ isEmailVerified: true }),
    );
    // Даже формально верный код не превращает confirm-email в беспарольный вход.
    services.emailVerificationCodesService.verifyForUser.mockResolvedValue(
      true,
    );

    const verifiedUserError = await services.registrationService
      .confirmEmail({
        email: 'user@example.com',
        code: '000000',
      })
      .catch((error: unknown) => error);

    services.usersService.findByEmail.mockResolvedValue(null);
    const missingAccountError = await services.registrationService
      .confirmEmail({
        email: 'missing@example.com',
        code: '000000',
      })
      .catch((error: unknown) => error);

    expect(verifiedUserError).toBeInstanceOf(BadRequestException);
    expect((verifiedUserError as Error).message).toBe(
      (missingAccountError as Error).message,
    );
    expect(
      services.refreshSessionsService.createForUser,
    ).not.toHaveBeenCalled();
    expect(services.jwtService.sign).not.toHaveBeenCalled();
  });

  it('resendConfirmationCode sends a code only to an unverified account', async () => {
    const neutralResponse = {
      status: 'verification_sent',
      message: 'We sent a confirmation code.',
    };

    services.usersService.findByEmail.mockResolvedValue(
      buildUser({ isEmailVerified: true }),
    );
    await expect(
      services.registrationService.resendConfirmationCode({
        email: 'user@example.com',
      }),
    ).resolves.toEqual(neutralResponse);
    expect(
      services.emailVerificationCodesService.createForUser,
    ).not.toHaveBeenCalled();

    services.usersService.findByEmail.mockResolvedValue(
      buildUser({ isEmailVerified: false }),
    );
    await expect(
      services.registrationService.resendConfirmationCode({
        email: 'user@example.com',
      }),
    ).resolves.toEqual({ ...neutralResponse, verificationCode });
  });
});
