// Отвечает за доступ к refresh-сессиям пользователей через Prisma.
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class RefreshSessionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: { userId: string; tokenHash: string; expiresAt: Date }) {
    return this.prisma.refreshSession.create({
      data,
    });
  }

  findActiveById(id: string, now: Date) {
    return this.prisma.refreshSession.findFirst({
      where: {
        id,
        revokedAt: null,
        expiresAt: {
          gt: now,
        },
      },
      include: {
        user: true,
      },
    });
  }

  revoke(id: string) {
    return this.prisma.refreshSession.update({
      where: { id },
      data: {
        revokedAt: new Date(),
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
