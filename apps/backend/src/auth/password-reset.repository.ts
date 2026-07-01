// Атомарно завершает password reset: погашает код, меняет пароль и отзывает refresh-сессии.

import { Injectable } from '@nestjs/common';
import { EmailVerificationPurpose } from '../../generated/prisma/enums';
import { EMAIL_VERIFICATION_CODE_MAX_ATTEMPTS } from '../core/email-verification-codes/email-verification-code.constants';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PasswordResetRepository {
  constructor(private readonly prisma: PrismaService) {}

  complete(data: {
    verificationCodeId: string;
    userId: string;
    passwordHash: string;
    now: Date;
  }) {
    return this.prisma.$transaction(async (transaction) => {
      const consumed = await transaction.emailVerificationCode.updateMany({
        where: {
          id: data.verificationCodeId,
          userId: data.userId,
          purpose: EmailVerificationPurpose.PASSWORD_RESET,
          consumedAt: null,
          expiresAt: {
            gt: data.now,
          },
          attempts: {
            lt: EMAIL_VERIFICATION_CODE_MAX_ATTEMPTS,
          },
        },
        data: {
          consumedAt: data.now,
        },
      });

      if (consumed.count !== 1) {
        return false;
      }

      await transaction.user.update({
        where: { id: data.userId },
        data: {
          passwordHash: data.passwordHash,
        },
      });

      await transaction.refreshSession.updateMany({
        where: {
          userId: data.userId,
          revokedAt: null,
        },
        data: {
          revokedAt: data.now,
        },
      });

      return true;
    });
  }
}
