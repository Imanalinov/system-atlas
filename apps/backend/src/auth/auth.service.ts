// Отвечает за вход, продление и завершение сессии, а также за профиль текущего пользователя.
import { Injectable, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { RefreshSessionsService } from '../core/refresh-sessions/refresh-sessions.service';
import { PublicUser } from '../core/users/types/user-public.type';
import { UsersService } from '../core/users/users.service';
import { hashPassword, normalizeEmail } from './auth-credentials.util';
import { AuthTokensService } from './auth-tokens.service';
import { LoginDto } from './dto/login.dto';
import {
  EmailVerificationRequiredResponse,
  VerificationCodeResponse,
} from './types/auth-response.type';
import { JwtPayload } from './types/jwt-payload.type';
import { VerificationCodeSenderService } from './verification-code-sender.service';

@Injectable()
export class AuthService {
  // Хеш случайного пароля той же стоимости: вход с неизвестным email занимает столько же
  // времени, сколько с неверным паролем, и не выдаёт существование аккаунта.
  private readonly unknownUserPasswordHash = hashPassword(randomUUID());

  constructor(
    private readonly usersService: UsersService,
    private readonly refreshSessionsService: RefreshSessionsService,
    private readonly verificationCodeSenderService: VerificationCodeSenderService,
    private readonly authTokensService: AuthTokensService,
  ) {}

  async login(loginDto: LoginDto) {
    const email = normalizeEmail(loginDto.email);

    const user = await this.usersService.findByEmail(email);

    const isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user?.passwordHash ?? (await this.unknownUserPasswordHash),
    );

    if (!user || !isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isEmailVerified) {
      const verificationCode =
        await this.verificationCodeSenderService.sendAccountCreationCode(user);

      return this.buildEmailVerificationRequiredResponse(
        user,
        verificationCode,
      );
    }

    // Момент входа фиксируется здесь, а не в GET /me: чтение профиля не пишет в БД.
    const signedInUser = await this.usersService.updateLastSignedInAt(user.id);

    return this.authTokensService.issueForUser(signedInUser);
  }

  async refresh(refreshToken: string) {
    const refreshSession =
      await this.refreshSessionsService.rotate(refreshToken);

    return this.authTokensService.issueForUser(refreshSession.user, {
      refreshToken: refreshSession.refreshToken,
      refreshTokenExpiresAt: refreshSession.refreshTokenExpiresAt,
    });
  }

  async logout(refreshToken: string) {
    await this.refreshSessionsService.revoke(refreshToken);
  }

  // Чистое чтение профиля без побочных эффектов; lastSignedInAt обновляется при входе.
  async me(userId: string) {
    const user = await this.usersService.findById(userId);

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return user;
  }

  async validateUser(payload: JwtPayload) {
    const user = await this.usersService.findById(payload.sub);

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return user;
  }

  private buildEmailVerificationRequiredResponse(
    user: PublicUser,
    verificationCode?: VerificationCodeResponse,
  ): EmailVerificationRequiredResponse {
    return {
      status: 'email_verification_required',
      message: 'We sent a confirmation code.',
      user: this.usersService.toPublicUser(user),
      ...(verificationCode ? { verificationCode } : {}),
    };
  }
}
