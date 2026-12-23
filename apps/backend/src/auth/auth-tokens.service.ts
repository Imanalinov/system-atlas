// Отвечает за выпуск access token и refresh-сессии для вошедшего пользователя.
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { RefreshSessionsService } from '../core/refresh-sessions/refresh-sessions.service';
import { PublicUser } from '../core/users/types/user-public.type';
import { UsersService } from '../core/users/users.service';
import { AuthResponseWithRefreshToken } from './types/auth-response.type';

@Injectable()
export class AuthTokensService {
  constructor(
    private readonly usersService: UsersService,
    private readonly refreshSessionsService: RefreshSessionsService,
    private readonly jwtService: JwtService,
  ) {}

  // Без готовой refresh-сессии создаёт новую; при ротации получает уже выпущенную.
  async issueForUser(
    user: PublicUser,
    existingRefreshSession?: {
      refreshToken: string;
      refreshTokenExpiresAt: Date;
    },
  ): Promise<AuthResponseWithRefreshToken> {
    const publicUser = this.usersService.toPublicUser(user);
    const refreshSession =
      existingRefreshSession ??
      (await this.refreshSessionsService.createForUser(user.id));

    return {
      accessToken: this.jwtService.sign({
        sub: user.id,
        email: user.email,
      }),
      refreshToken: refreshSession.refreshToken,
      refreshTokenExpiresAt: refreshSession.refreshTokenExpiresAt,
      user: publicUser,
    };
  }
}
