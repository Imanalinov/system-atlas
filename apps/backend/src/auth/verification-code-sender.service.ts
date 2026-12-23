// Отвечает за выпуск кода подтверждения и его отправку пользователю.
import { Injectable } from '@nestjs/common';
import { EmailVerificationPurpose } from '../../generated/prisma/enums';
import { EmailSenderService } from '../core/email-sender/email-sender.service';
import { EmailVerificationCodesService } from '../core/email-verification-codes/email-verification-codes.service';
import { VerificationCodeResponse } from './types/auth-response.type';

const PASSWORD_RESET_CODE_TTL_MINUTES = 15;

type CodeRecipient = {
  id: string;
  email: string;
};

@Injectable()
export class VerificationCodeSenderService {
  constructor(
    private readonly emailVerificationCodesService: EmailVerificationCodesService,
    private readonly emailSenderService: EmailSenderService,
  ) {}

  async sendAccountCreationCode(user: CodeRecipient) {
    const verificationCode =
      await this.emailVerificationCodesService.createForUser({
        userId: user.id,
        purpose: EmailVerificationPurpose.ACCOUNT_CREATION,
      });

    return this.deliver(
      user.email,
      EmailVerificationPurpose.ACCOUNT_CREATION,
      verificationCode,
    );
  }

  async sendPasswordResetCode(user: CodeRecipient) {
    const verificationCode =
      await this.emailVerificationCodesService.createForUser({
        userId: user.id,
        purpose: EmailVerificationPurpose.PASSWORD_RESET,
        ttlMinutes: PASSWORD_RESET_CODE_TTL_MINUTES,
      });

    return this.deliver(
      user.email,
      EmailVerificationPurpose.PASSWORD_RESET,
      verificationCode,
    );
  }

  // Возвращает код, только если письмо не отправлялось: так локальная среда работает без SMTP.
  private async deliver(
    email: string,
    purpose: EmailVerificationPurpose,
    verificationCode: VerificationCodeResponse,
  ) {
    const delivered = await this.emailSenderService.sendVerificationCode({
      email,
      code: verificationCode.code,
      expiresAt: verificationCode.expiresAt,
      purpose,
    });

    return delivered ? undefined : verificationCode;
  }
}
