// Отвечает за доступ к данным пользователей через Prisma.
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
    });
  }

  findById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
    });
  }

  create(data: { email: string; name: string; passwordHash: string }) {
    return this.prisma.user.create({
      data,
    });
  }

  markEmailVerified(id: string) {
    return this.prisma.user.update({
      where: { id },
      data: {
        isEmailVerified: true,
      },
    });
  }

  updatePasswordHash(id: string, passwordHash: string) {
    return this.prisma.user.update({
      where: { id },
      data: {
        passwordHash,
      },
    });
  }

  updateLastSignedInAt(id: string) {
    return this.prisma.user.update({
      where: { id },
      data: {
        lastSignedInAt: new Date(),
      },
    });
  }
}
