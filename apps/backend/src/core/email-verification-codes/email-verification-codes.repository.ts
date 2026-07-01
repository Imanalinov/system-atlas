// Отвечает за доступ к одноразовым email-кодам подтверждения через Prisma.
import { Injectable } from '@nestjs/common';
import { EmailVerificationPurpose } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class EmailVerificationCodesRepository {
  constructor(private readonly prisma: PrismaService) {}

  invalidateActiveForUserPurpose(params: {
    userId: string;
    purpose: EmailVerificationPurpose;
  }) {
    return this.prisma.emailVerificationCode.updateMany({
      where: {
        userId: params.userId,
        purpose: params.purpose,
        consumedAt: null,
      },
      data: {
        consumedAt: new Date(),
      },
    });
  }

  create(data: {
    userId: string;
    codeHash: string;
    purpose: EmailVerificationPurpose;
    expiresAt: Date;
  }) {
    return this.prisma.emailVerificationCode.create({
      data,
    });
  }

  findLatestActiveForUserPurpose(params: {
    userId: string;
    purpose: EmailVerificationPurpose;
    now: Date;
  }) {
    return this.prisma.emailVerificationCode.findFirst({
      where: {
        userId: params.userId,
        purpose: params.purpose,
        consumedAt: null,
        expiresAt: {
          gt: params.now,
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  incrementAttemptsIfActive(params: {
    id: string;
    now: Date;
    maxAttempts: number;
  }) {
    return this.prisma.emailVerificationCode.updateMany({
      where: {
        id: params.id,
        consumedAt: null,
        expiresAt: {
          gt: params.now,
        },
        attempts: {
          lt: params.maxAttempts,
        },
      },
      data: {
        attempts: {
          increment: 1,
        },
      },
    });
  }

  consumeIfActive(params: { id: string; now: Date; maxAttempts: number }) {
    return this.prisma.emailVerificationCode.updateMany({
      where: {
        id: params.id,
        consumedAt: null,
        expiresAt: {
          gt: params.now,
        },
        attempts: {
          lt: params.maxAttempts,
        },
      },
      data: {
        consumedAt: params.now,
      },
    });
  }

  deleteExpired(now: Date) {
    return this.prisma.emailVerificationCode.deleteMany({
      where: {
        expiresAt: {
          lt: now,
        },
      },
    });
  }
}
