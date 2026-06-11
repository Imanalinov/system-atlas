// Отвечает за выпуск и проверку одноразовых email-кодов подтверждения.
import { Injectable } from '@nestjs/common';
import { EmailVerificationPurpose } from '../../../generated/prisma/enums';
import { randomInt } from 'crypto';
import * as bcrypt from 'bcrypt';
import { EmailVerificationCodesRepository } from './email-verification-codes.repository';

@Injectable()
export class EmailVerificationCodesService {
  private readonly codeLength = 6;
  private readonly codeHashSaltRounds = 10;
  private readonly defaultTtlMinutes = 30;
  private readonly maxAttempts = 5;

  constructor(
    private readonly emailVerificationCodesRepository: EmailVerificationCodesRepository,
  ) {}

  async createForUser(params: {
    userId: string;
    purpose: EmailVerificationPurpose;
    ttlMinutes?: number;
  }) {
    const code = this.generateNumericCode();
    const codeHash = await bcrypt.hash(code, this.codeHashSaltRounds);
    const expiresAt = this.buildExpiresAt(
      params.ttlMinutes ?? this.defaultTtlMinutes,
    );

    await this.emailVerificationCodesRepository.invalidateActiveForUserPurpose({
      userId: params.userId,
      purpose: params.purpose,
    });

    await this.emailVerificationCodesRepository.create({
      userId: params.userId,
      codeHash,
      purpose: params.purpose,
      expiresAt,
    });

    return {
      code,
      expiresAt,
    };
  }

  async verifyForUser(params: {
    userId: string;
    purpose: EmailVerificationPurpose;
    code: string;
  }) {
    const verificationCode =
      await this.emailVerificationCodesRepository.findLatestActiveForUserPurpose(
        {
          userId: params.userId,
          purpose: params.purpose,
          now: new Date(),
        },
      );

    if (!verificationCode || verificationCode.attempts >= this.maxAttempts) {
      return false;
    }

    const isCodeValid = await bcrypt.compare(
      params.code,
      verificationCode.codeHash,
    );

    if (!isCodeValid) {
      await this.emailVerificationCodesRepository.incrementAttempts(
        verificationCode.id,
      );

      return false;
    }

    await this.emailVerificationCodesRepository.consume(verificationCode.id);

    return true;
  }

  private generateNumericCode() {
    const min = 10 ** (this.codeLength - 1);
    const max = 10 ** this.codeLength;

    return randomInt(min, max).toString();
  }

  private buildExpiresAt(ttlMinutes: number) {
    return new Date(Date.now() + ttlMinutes * 60 * 1000);
  }
}
