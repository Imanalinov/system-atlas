// Проверяет транзакционную границу завершения password reset.

import { EmailVerificationPurpose } from '../../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordResetRepository } from './password-reset.repository';

describe('PasswordResetRepository', () => {
  const now = new Date('2026-07-01T12:00:00.000Z');

  let repository: PasswordResetRepository;
  let transaction: {
    emailVerificationCode: {
      updateMany: jest.Mock;
    };
    user: {
      update: jest.Mock;
    };
    refreshSession: {
      updateMany: jest.Mock;
    };
  };

  beforeEach(() => {
    transaction = {
      emailVerificationCode: {
        updateMany: jest.fn(),
      },
      user: {
        update: jest.fn(),
      },
      refreshSession: {
        updateMany: jest.fn(),
      },
    };
    const prisma = {
      $transaction: jest.fn((operation) => operation(transaction)),
    };
    repository = new PasswordResetRepository(
      prisma as unknown as PrismaService,
    );
  });

  it('consumes code, updates password and revokes sessions in one transaction', async () => {
    transaction.emailVerificationCode.updateMany.mockResolvedValue({
      count: 1,
    });

    await expect(
      repository.complete({
        verificationCodeId: 'code-id',
        userId: 'user-id',
        passwordHash: 'password-hash',
        now,
      }),
    ).resolves.toBe(true);

    expect(transaction.emailVerificationCode.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'code-id',
        userId: 'user-id',
        purpose: EmailVerificationPurpose.PASSWORD_RESET,
        consumedAt: null,
        expiresAt: {
          gt: now,
        },
        attempts: {
          lt: 5,
        },
      },
      data: {
        consumedAt: now,
      },
    });
    expect(transaction.user.update).toHaveBeenCalledWith({
      where: { id: 'user-id' },
      data: {
        passwordHash: 'password-hash',
      },
    });
    expect(transaction.refreshSession.updateMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-id',
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });
  });

  it('does not change password when the code loses the consume race', async () => {
    transaction.emailVerificationCode.updateMany.mockResolvedValue({
      count: 0,
    });

    await expect(
      repository.complete({
        verificationCodeId: 'code-id',
        userId: 'user-id',
        passwordHash: 'password-hash',
        now,
      }),
    ).resolves.toBe(false);

    expect(transaction.user.update).not.toHaveBeenCalled();
    expect(transaction.refreshSession.updateMany).not.toHaveBeenCalled();
  });
});
