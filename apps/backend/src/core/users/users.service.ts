// Отвечает за бизнес-операции с пользователями.
import { Injectable } from '@nestjs/common';
import { User } from '../../../generated/prisma/client';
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

  toPublicUser(user: User): PublicUser {
    const { passwordHash: privatePasswordHash, ...publicUser } = user;
    void privatePasswordHash;

    return publicUser;
  }
}
