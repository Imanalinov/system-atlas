// Отвечает за выпуск, ротацию и отзыв refresh token сессий.
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import * as bcrypt from 'bcrypt';
import { RefreshSessionsRepository } from './refresh-sessions.repository';

@Injectable()
export class RefreshSessionsService {
  private readonly tokenHashSaltRounds = 12;
  private readonly refreshTtlDays = 30;

  constructor(
    private readonly refreshSessionsRepository: RefreshSessionsRepository,
  ) {}

  async createForUser(userId: string) {
    const secret = this.generateSecret();
    const tokenHash = await bcrypt.hash(secret, this.tokenHashSaltRounds);
    const expiresAt = this.buildExpiresAt();

    const session = await this.refreshSessionsRepository.create({
      userId,
      tokenHash,
      expiresAt,
    });

    return {
      refreshToken: this.buildRefreshToken(session.id, secret),
      refreshTokenExpiresAt: expiresAt,
    };
  }

  async rotate(refreshToken: string) {
    const session = await this.validateRefreshToken(refreshToken);

    await this.refreshSessionsRepository.revoke(session.id);

    const nextRefreshSession = await this.createForUser(session.userId);

    return {
      user: session.user,
      refreshToken: nextRefreshSession.refreshToken,
      refreshTokenExpiresAt: nextRefreshSession.refreshTokenExpiresAt,
    };
  }

  async revoke(refreshToken: string) {
    const session = await this.validateRefreshToken(refreshToken);

    await this.refreshSessionsRepository.revoke(session.id);
  }

  revokeAllForUser(userId: string) {
    return this.refreshSessionsRepository.revokeAllActiveForUser(userId);
  }

  private async validateRefreshToken(refreshToken: string) {
    const parsedToken = this.parseRefreshToken(refreshToken);
    const session = await this.refreshSessionsRepository.findActiveById(
      parsedToken.sessionId,
      new Date(),
    );

    if (!session) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const isSecretValid = await bcrypt.compare(
      parsedToken.secret,
      session.tokenHash,
    );

    if (!isSecretValid) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    return session;
  }

  private parseRefreshToken(refreshToken: string) {
    const [sessionId, secret] = refreshToken.split('.');

    if (!sessionId || !secret) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    return { sessionId, secret };
  }

  private buildRefreshToken(sessionId: string, secret: string) {
    return `${sessionId}.${secret}`;
  }

  private generateSecret() {
    return randomBytes(32).toString('base64url');
  }

  private buildExpiresAt() {
    return new Date(Date.now() + this.refreshTtlDays * 24 * 60 * 60 * 1000);
  }
}
