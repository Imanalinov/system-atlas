// Отвечает за доступ к данным пользователей через Prisma.
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PUBLIC_USER_SELECT } from './types/user-public.type';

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
      select: PUBLIC_USER_SELECT,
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
      select: PUBLIC_USER_SELECT,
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
      select: PUBLIC_USER_SELECT,
    });
  }
}
