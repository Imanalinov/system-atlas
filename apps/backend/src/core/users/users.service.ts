// Отвечает за бизнес-операции с пользователями.
import { Injectable } from '@nestjs/common';
import { UsersRepository } from './users.repository';
import { PublicUser } from './types/user-public.type';

@Injectable()
export class UsersService {
  constructor(private readonly usersRepository: UsersRepository) {}

  findByEmail(email: string) {
    return this.usersRepository.findByEmail(email.toLowerCase());
  }

  findById(id: string) {
    return this.usersRepository.findById(id);
  }

  create(data: { email: string; name: string; passwordHash: string }) {
    return this.usersRepository.create({
      email: data.email.toLowerCase(),
      name: data.name,
      passwordHash: data.passwordHash,
    });
  }

  markEmailVerified(id: string) {
    return this.usersRepository.markEmailVerified(id);
  }

  updatePasswordHash(id: string, passwordHash: string) {
    return this.usersRepository.updatePasswordHash(id, passwordHash);
  }

  updateLastSignedInAt(id: string) {
    return this.usersRepository.updateLastSignedInAt(id);
  }

  toPublicUser(user: PublicUser): PublicUser {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      lastSignedInAt: user.lastSignedInAt,
      isEmailVerified: user.isEmailVerified,
    };
  }
}
