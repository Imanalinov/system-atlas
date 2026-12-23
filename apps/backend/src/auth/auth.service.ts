// Отвечает за регистрацию, вход и выпуск auth tokens.
import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { EmailVerificationPurpose } from '../../generated/prisma/enums';
import { isUniqueConstraintViolation } from '../common/database/unique-constraint';
import { EmailSenderService } from '../core/email-sender/email-sender.service';
import { EmailVerificationCodesService } from '../core/email-verification-codes/email-verification-codes.service';
import { RefreshSessionsService } from '../core/refresh-sessions/refresh-sessions.service';
import { PublicUser } from '../core/users/types/user-public.type';
import { UsersService } from '../core/users/users.service';
import { ConfirmEmailDto } from './dto/confirm-email.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RequestPasswordResetDto } from './dto/request-password-reset.dto';
import { ResendConfirmationCodeDto } from './dto/resend-confirmation-code.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { RegistrationProvisioningRepository } from './registration-provisioning.repository';
import {
  AuthResponseWithRefreshToken,
  EmailVerificationRequiredResponse,
  PasswordResetCodeSentResponse,
  PasswordResetCompletedResponse,
  VerificationCodeResponse,
  VerificationSentResponse,
} from './types/auth-response.type';
import { JwtPayload } from './types/jwt-payload.type';
import { PasswordResetRepository } from './password-reset.repository';

@Injectable()
export class AuthService {
  private readonly passwordSaltRounds = 12;
  private readonly passwordResetCodeTtlMinutes = 15;
  // Хеш случайного пароля той же стоимости: вход с неизвестным email занимает столько же
  // времени, сколько с неверным паролем, и не выдаёт существование аккаунта.
  private readonly unknownUserPasswordHash = bcrypt.hash(
    randomUUID(),
    this.passwordSaltRounds,
  );

  constructor(
    private readonly usersService: UsersService,
    private readonly emailSenderService: EmailSenderService,
    private readonly emailVerificationCodesService: EmailVerificationCodesService,
    private readonly refreshSessionsService: RefreshSessionsService,
    private readonly jwtService: JwtService,
    private readonly registrationProvisioningRepository: RegistrationProvisioningRepository,
    private readonly passwordResetRepository: PasswordResetRepository,
  ) {}

  async register(registerDto: RegisterDto) {
    const email = this.normalizeEmail(registerDto.email);

    if (registerDto.password !== registerDto.confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }

    const existingUser = await this.usersService.findByEmail(email);

    if (existingUser) {
      return this.buildVerificationSentResponse();
    }

    const passwordHash = await bcrypt.hash(
      registerDto.password,
      this.passwordSaltRounds,
    );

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

    const verificationCode = await this.createAccountCreationCodeForUser(
      user.id,
      user.email,
    );

    return this.buildVerificationSentResponse(verificationCode);
  }

  private buildPersonalWorkspaceName(name: string) {
    return `${name}'s Workspace`;
  }

  async login(loginDto: LoginDto) {
    const email = this.normalizeEmail(loginDto.email);

    const user = await this.usersService.findByEmail(email);

    const isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user?.passwordHash ?? (await this.unknownUserPasswordHash),
    );

    if (!user || !isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isEmailVerified) {
      const verificationCode = await this.createAccountCreationCodeForUser(
        user.id,
        user.email,
      );

      return this.buildEmailVerificationRequiredResponse(
        user,
        verificationCode,
      );
    }

    // Момент входа фиксируется здесь, а не в GET /me: чтение профиля не пишет в БД.
    const signedInUser = await this.usersService.updateLastSignedInAt(user.id);

    return this.buildAuthResponse(signedInUser);
  }

  async confirmEmail(confirmEmailDto: ConfirmEmailDto) {
    const email = this.normalizeEmail(confirmEmailDto.email);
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

    return this.buildAuthResponse(verifiedUser);
  }

  async resendConfirmationCode(
    resendConfirmationCodeDto: ResendConfirmationCodeDto,
  ) {
    const email = this.normalizeEmail(resendConfirmationCodeDto.email);
    const user = await this.usersService.findByEmail(email);
    let verificationCode: VerificationCodeResponse | undefined;

    if (user && !user.isEmailVerified) {
      verificationCode = await this.createAccountCreationCodeForUser(
        user.id,
        user.email,
      );
    }

    return this.buildVerificationSentResponse(verificationCode);
  }

  async requestPasswordReset(
    requestPasswordResetDto: RequestPasswordResetDto,
  ): Promise<PasswordResetCodeSentResponse> {
    const email = this.normalizeEmail(requestPasswordResetDto.email);
    const user = await this.usersService.findByEmail(email);
    let verificationCode: VerificationCodeResponse | undefined;

    if (user) {
      const createdCode =
        await this.emailVerificationCodesService.createForUser({
          userId: user.id,
          purpose: EmailVerificationPurpose.PASSWORD_RESET,
          ttlMinutes: this.passwordResetCodeTtlMinutes,
        });
      verificationCode = await this.deliverVerificationCode({
        email,
        purpose: EmailVerificationPurpose.PASSWORD_RESET,
        verificationCode: createdCode,
      });
    }

    return this.buildPasswordResetCodeSentResponse(verificationCode);
  }

  async resetPassword(
    resetPasswordDto: ResetPasswordDto,
  ): Promise<PasswordResetCompletedResponse> {
    const email = this.normalizeEmail(resetPasswordDto.email);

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

    const passwordHash = await bcrypt.hash(
      resetPasswordDto.password,
      this.passwordSaltRounds,
    );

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

  async refresh(refreshToken: string) {
    const refreshSession =
      await this.refreshSessionsService.rotate(refreshToken);

    return this.buildAuthResponse(refreshSession.user, {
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

  private buildVerificationSentResponse(
    verificationCode?: VerificationCodeResponse,
  ): VerificationSentResponse {
    return {
      status: 'verification_sent',
      message: 'We sent a confirmation code.',
      ...(verificationCode ? { verificationCode } : {}),
    };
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

  private async createAccountCreationCodeForUser(
    userId: string,
    email: string,
  ) {
    const verificationCode =
      await this.emailVerificationCodesService.createForUser({
        userId,
        purpose: EmailVerificationPurpose.ACCOUNT_CREATION,
      });

    return this.deliverVerificationCode({
      email,
      purpose: EmailVerificationPurpose.ACCOUNT_CREATION,
      verificationCode,
    });
  }

  private async deliverVerificationCode(params: {
    email: string;
    purpose: EmailVerificationPurpose;
    verificationCode: VerificationCodeResponse;
  }) {
    const delivered = await this.emailSenderService.sendVerificationCode({
      email: params.email,
      code: params.verificationCode.code,
      expiresAt: params.verificationCode.expiresAt,
      purpose: params.purpose,
    });

    return delivered ? undefined : params.verificationCode;
  }

  private async buildAuthResponse(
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

  private normalizeEmail(email: string) {
    return email.trim().toLowerCase();
  }
}
