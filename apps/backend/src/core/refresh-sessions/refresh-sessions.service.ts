// Отвечает за выпуск, ротацию и отзыв refresh token сессий.
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { randomBytes, randomUUID } from 'crypto';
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
    const sessionData = await this.buildSessionData();
    const familyId = randomUUID();

    const session = await this.refreshSessionsRepository.create({
      userId,
      familyId,
      tokenHash: sessionData.tokenHash,
      expiresAt: sessionData.expiresAt,
    });

    return {
      refreshToken: this.buildRefreshToken(session.id, sessionData.secret),
      refreshTokenExpiresAt: sessionData.expiresAt,
    };
  }

  async rotate(refreshToken: string) {
    const session = await this.findAndValidateRefreshToken(refreshToken);
    const now = new Date();

    if (session.revokedAt || session.expiresAt <= now) {
      if (session.revokedAt) {
        await this.refreshSessionsRepository.revokeActiveFamily(
          session.familyId,
          now,
        );
      }
      throw new UnauthorizedException('Invalid refresh token');
    }

    const nextSessionId = randomUUID();
    const nextSessionData = await this.buildSessionData();
    const rotated = await this.refreshSessionsRepository.rotateIfActive({
      currentSessionId: session.id,
      nextSessionId,
      userId: session.userId,
      familyId: session.familyId,
      tokenHash: nextSessionData.tokenHash,
      expiresAt: nextSessionData.expiresAt,
      now,
    });

    if (!rotated) {
      await this.refreshSessionsRepository.revokeActiveFamily(
        session.familyId,
        new Date(),
      );
      throw new UnauthorizedException('Invalid refresh token');
    }

    return {
      user: session.user,
      refreshToken: this.buildRefreshToken(
        nextSessionId,
        nextSessionData.secret,
      ),
      refreshTokenExpiresAt: nextSessionData.expiresAt,
    };
  }

  async revoke(refreshToken: string) {
    const session = await this.findAndValidateRefreshToken(refreshToken);
    const now = new Date();

    if (session.revokedAt || session.expiresAt <= now) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const revoked = await this.refreshSessionsRepository.revokeIfActive(
      session.id,
      now,
    );

    if (revoked.count !== 1) {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  revokeAllForUser(userId: string) {
    return this.refreshSessionsRepository.revokeAllActiveForUser(userId);
  }

  private async findAndValidateRefreshToken(refreshToken: string) {
    const parsedToken = this.parseRefreshToken(refreshToken);
    const session = await this.refreshSessionsRepository.findById(
      parsedToken.sessionId,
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
    const parts = refreshToken.split('.');

    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    return {
      sessionId: parts[0],
      secret: parts[1],
    };
  }

  private buildRefreshToken(sessionId: string, secret: string) {
    return `${sessionId}.${secret}`;
  }

  private generateSecret() {
    return randomBytes(32).toString('base64url');
  }

  private async buildSessionData() {
    const secret = this.generateSecret();
    const tokenHash = await bcrypt.hash(secret, this.tokenHashSaltRounds);

    return {
      secret,
      tokenHash,
      expiresAt: this.buildExpiresAt(),
    };
  }

  private buildExpiresAt() {
    return new Date(Date.now() + this.refreshTtlDays * 24 * 60 * 60 * 1000);
  }
}
