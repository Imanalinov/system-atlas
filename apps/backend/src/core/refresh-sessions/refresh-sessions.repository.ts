// Отвечает за доступ к refresh-сессиям пользователей через Prisma.
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class RefreshSessionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: {
    userId: string;
    familyId: string;
    tokenHash: string;
    expiresAt: Date;
  }) {
    return this.prisma.refreshSession.create({
      data,
    });
  }

  findById(id: string) {
    return this.prisma.refreshSession.findUnique({
      where: { id },
      include: {
        user: true,
      },
    });
  }

  rotateIfActive(data: {
    currentSessionId: string;
    nextSessionId: string;
    userId: string;
    familyId: string;
    tokenHash: string;
    expiresAt: Date;
    now: Date;
  }) {
    return this.prisma.$transaction(async (transaction) => {
      const revoked = await transaction.refreshSession.updateMany({
        where: {
          id: data.currentSessionId,
          revokedAt: null,
          expiresAt: {
            gt: data.now,
          },
        },
        data: {
          revokedAt: data.now,
        },
      });

      if (revoked.count !== 1) {
        return false;
      }

      await transaction.refreshSession.create({
        data: {
          id: data.nextSessionId,
          userId: data.userId,
          familyId: data.familyId,
          tokenHash: data.tokenHash,
          expiresAt: data.expiresAt,
        },
      });

      await transaction.refreshSession.update({
        where: { id: data.currentSessionId },
        data: {
          replacedById: data.nextSessionId,
        },
      });

      return true;
    });
  }

  revokeIfActive(id: string, now: Date) {
    return this.prisma.refreshSession.updateMany({
      where: {
        id,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });
  }

  revokeActiveFamily(familyId: string, now: Date) {
    return this.prisma.refreshSession.updateMany({
      where: {
        familyId,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });
  }

  revokeAllActiveForUser(userId: string) {
    return this.prisma.refreshSession.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }

  deleteExpired(now: Date) {
    return this.prisma.refreshSession.deleteMany({
      where: {
        expiresAt: {
          lt: now,
        },
      },
    });
  }
}
