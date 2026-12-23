// Отвечает за регистрацию аккаунта и подтверждение email кодом.
import { BadRequestException, Injectable } from '@nestjs/common';
import { EmailVerificationPurpose } from '../../generated/prisma/enums';
import { isUniqueConstraintViolation } from '../common/database/unique-constraint';
import { EmailVerificationCodesService } from '../core/email-verification-codes/email-verification-codes.service';
import { UsersService } from '../core/users/users.service';
import { hashPassword, normalizeEmail } from './auth-credentials.util';
import { AuthTokensService } from './auth-tokens.service';
import { ConfirmEmailDto } from './dto/confirm-email.dto';
import { RegisterDto } from './dto/register.dto';
import { ResendConfirmationCodeDto } from './dto/resend-confirmation-code.dto';
import { RegistrationProvisioningRepository } from './registration-provisioning.repository';
import {
  VerificationCodeResponse,
  VerificationSentResponse,
} from './types/auth-response.type';
import { VerificationCodeSenderService } from './verification-code-sender.service';

@Injectable()
export class RegistrationService {
  constructor(
    private readonly usersService: UsersService,
    private readonly emailVerificationCodesService: EmailVerificationCodesService,
    private readonly registrationProvisioningRepository: RegistrationProvisioningRepository,
    private readonly verificationCodeSenderService: VerificationCodeSenderService,
    private readonly authTokensService: AuthTokensService,
  ) {}

  async register(registerDto: RegisterDto) {
    const email = normalizeEmail(registerDto.email);

    if (registerDto.password !== registerDto.confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }

    const existingUser = await this.usersService.findByEmail(email);

    if (existingUser) {
      return this.buildVerificationSentResponse();
    }

    const passwordHash = await hashPassword(registerDto.password);

    const name = registerDto.name.trim();
    const user = await this.registrationProvisioningRepository
      .createUserWithPersonalWorkspace({
        email,
        name,
        passwordHash,
        workspaceName: this.buildPersonalWorkspaceName(name),
      })
      .catch((error: unknown) => {
        // Гонка параллельных регистраций: уникальный индекс email сработал после
        // проверки — отвечаем так же, как для уже существующего пользователя.
        if (isUniqueConstraintViolation(error)) {
          return null;
        }
        throw error;
      });

    if (!user) {
      return this.buildVerificationSentResponse();
    }

    const verificationCode =
      await this.verificationCodeSenderService.sendAccountCreationCode(user);

    return this.buildVerificationSentResponse(verificationCode);
  }

  private buildPersonalWorkspaceName(name: string) {
    return `${name}'s Workspace`;
  }

  async confirmEmail(confirmEmailDto: ConfirmEmailDto) {
    const email = normalizeEmail(confirmEmailDto.email);
    const user = await this.usersService.findByEmail(email);

    // Подтверждённый аккаунт входит только по паролю: сессия без проверки кода
    // открыла бы его любому, кто знает email. Ответ не раскрывает, что аккаунт есть.
    if (!user || user.isEmailVerified) {
      throw new BadRequestException('Invalid confirmation code');
    }

    const isCodeValid = await this.emailVerificationCodesService.verifyForUser({
      userId: user.id,
      purpose: EmailVerificationPurpose.ACCOUNT_CREATION,
      code: confirmEmailDto.code,
    });

    if (!isCodeValid) {
      throw new BadRequestException('Invalid confirmation code');
    }

    await this.usersService.markEmailVerified(user.id);

    // Подтверждение email завершает первый вход — фиксируем момент входа.
    const verifiedUser = await this.usersService.updateLastSignedInAt(user.id);

    return this.authTokensService.issueForUser(verifiedUser);
  }

  async resendConfirmationCode(
    resendConfirmationCodeDto: ResendConfirmationCodeDto,
  ) {
    const email = normalizeEmail(resendConfirmationCodeDto.email);
    const user = await this.usersService.findByEmail(email);
    let verificationCode: VerificationCodeResponse | undefined;

    if (user && !user.isEmailVerified) {
      verificationCode =
        await this.verificationCodeSenderService.sendAccountCreationCode(user);
    }

    return this.buildVerificationSentResponse(verificationCode);
  }

  private buildVerificationSentResponse(
    verificationCode?: VerificationCodeResponse,
  ): VerificationSentResponse {
    return {
      status: 'verification_sent',
      message: 'We sent a confirmation code.',
      ...(verificationCode ? { verificationCode } : {}),
    };
  }
}
