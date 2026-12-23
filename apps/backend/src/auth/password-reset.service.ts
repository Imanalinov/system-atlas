// Отвечает за сброс пароля: отправка кода и установка нового пароля с отзывом сессий.
import { BadRequestException, Injectable } from '@nestjs/common';
import { EmailVerificationPurpose } from '../../generated/prisma/enums';
import { EmailVerificationCodesService } from '../core/email-verification-codes/email-verification-codes.service';
import { UsersService } from '../core/users/users.service';
import { hashPassword, normalizeEmail } from './auth-credentials.util';
import { RequestPasswordResetDto } from './dto/request-password-reset.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { PasswordResetRepository } from './password-reset.repository';
import {
  PasswordResetCodeSentResponse,
  PasswordResetCompletedResponse,
  VerificationCodeResponse,
} from './types/auth-response.type';
import { VerificationCodeSenderService } from './verification-code-sender.service';

@Injectable()
export class PasswordResetService {
  constructor(
    private readonly usersService: UsersService,
    private readonly emailVerificationCodesService: EmailVerificationCodesService,
    private readonly passwordResetRepository: PasswordResetRepository,
    private readonly verificationCodeSenderService: VerificationCodeSenderService,
  ) {}

  async requestPasswordReset(
    requestPasswordResetDto: RequestPasswordResetDto,
  ): Promise<PasswordResetCodeSentResponse> {
    const email = normalizeEmail(requestPasswordResetDto.email);
    const user = await this.usersService.findByEmail(email);
    let verificationCode: VerificationCodeResponse | undefined;

    if (user) {
      verificationCode =
        await this.verificationCodeSenderService.sendPasswordResetCode(user);
    }

    return this.buildPasswordResetCodeSentResponse(verificationCode);
  }

  async resetPassword(
    resetPasswordDto: ResetPasswordDto,
  ): Promise<PasswordResetCompletedResponse> {
    const email = normalizeEmail(resetPasswordDto.email);

    if (resetPasswordDto.password !== resetPasswordDto.confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }

    const user = await this.usersService.findByEmail(email);

    if (!user) {
      throw new BadRequestException('Invalid password reset code');
    }

    const verificationCode =
      await this.emailVerificationCodesService.validateForUser({
        userId: user.id,
        purpose: EmailVerificationPurpose.PASSWORD_RESET,
        code: resetPasswordDto.code,
      });

    if (!verificationCode) {
      throw new BadRequestException('Invalid password reset code');
    }

    const passwordHash = await hashPassword(resetPasswordDto.password);

    const completed = await this.passwordResetRepository.complete({
      verificationCodeId: verificationCode.id,
      userId: user.id,
      passwordHash,
      now: new Date(),
    });

    if (!completed) {
      throw new BadRequestException('Invalid password reset code');
    }

    return this.buildPasswordResetCompletedResponse();
  }

  private buildPasswordResetCodeSentResponse(
    verificationCode?: VerificationCodeResponse,
  ): PasswordResetCodeSentResponse {
    return {
      status: 'password_reset_code_sent',
      message: 'If the account exists, we sent a password reset code.',
      ...(verificationCode ? { verificationCode } : {}),
    };
  }

  private buildPasswordResetCompletedResponse(): PasswordResetCompletedResponse {
    return {
      status: 'password_reset_completed',
      message: 'Password updated.',
    };
  }
}
