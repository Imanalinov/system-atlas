// Отвечает за HTTP-запросы авторизации пользователей.
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBearerAuth,
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiExtraModels,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import {
  EnvironmentVariables,
  NodeEnvironment,
} from '../config/env.validation';
import { AuthService } from './auth.service';
import {
  AuthSuccessResponseDto,
  EmailVerificationRequiredResponseDto,
  PasswordResetCodeSentResponseDto,
  PasswordResetCompletedResponseDto,
  PublicUserDto,
  VerificationSentResponseDto,
} from './dto/auth-response.dto';
import { ConfirmEmailDto } from './dto/confirm-email.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RequestPasswordResetDto } from './dto/request-password-reset.dto';
import { ResendConfirmationCodeDto } from './dto/resend-confirmation-code.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { PasswordResetService } from './password-reset.service';
import { RegistrationService } from './registration.service';
import {
  AuthResponse,
  AuthResponseWithRefreshToken,
  EmailVerificationRequiredResponse,
} from './types/auth-response.type';
import { RequestUser } from './types/request-user.type';

type AuthenticatedRequest = Request & {
  user: RequestUser;
};

type CookieRequest = Request & {
  cookies?: Record<string, string | undefined>;
};

@Controller('auth')
@ApiTags('auth')
@ApiExtraModels(AuthSuccessResponseDto, EmailVerificationRequiredResponseDto)
@ApiBadRequestResponse({
  description: 'Request validation or business rule error',
})
@ApiUnauthorizedResponse({
  description: 'Missing or invalid credentials/token',
})
export class AuthController {
  private readonly refreshTokenCookieName = 'refreshToken';
  private readonly refreshTokenCookiePath = '/api/v1/auth';
  private readonly useSecureCookies: boolean;

  constructor(
    private readonly authService: AuthService,
    private readonly registrationService: RegistrationService,
    private readonly passwordResetService: PasswordResetService,
    configService: ConfigService<EnvironmentVariables, true>,
  ) {
    this.useSecureCookies =
      configService.get('NODE_ENV', { infer: true }) ===
      NodeEnvironment.Production;
  }

  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ default: { ttl: 60_000, limit: 3 } })
  @ApiOperation({ summary: 'Register user and send email confirmation code' })
  @ApiAcceptedResponse({ type: VerificationSentResponseDto })
  register(@Body() registerDto: RegisterDto) {
    return this.registrationService.register(registerDto);
  }

  @Post('login')
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @ApiOperation({
    summary: 'Login verified user or require email verification',
  })
  @ApiOkResponse({
    schema: {
      oneOf: [
        { $ref: getSchemaPath(AuthSuccessResponseDto) },
        { $ref: getSchemaPath(EmailVerificationRequiredResponseDto) },
      ],
    },
  })
  async login(
    @Body() loginDto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const authResponse = await this.authService.login(loginDto);

    return this.withRefreshCookie(response, authResponse);
  }

  @Post('confirm-email')
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @ApiOperation({ summary: 'Confirm account email by verification code' })
  @ApiOkResponse({ type: AuthSuccessResponseDto })
  async confirmEmail(
    @Body() confirmEmailDto: ConfirmEmailDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const authResponse =
      await this.registrationService.confirmEmail(confirmEmailDto);

    return this.withRefreshCookie(response, authResponse);
  }

  @Post('resend-confirmation-code')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ default: { ttl: 60_000, limit: 3 } })
  @ApiOperation({ summary: 'Reissue account confirmation code' })
  @ApiAcceptedResponse({ type: VerificationSentResponseDto })
  resendConfirmationCode(
    @Body() resendConfirmationCodeDto: ResendConfirmationCodeDto,
  ) {
    return this.registrationService.resendConfirmationCode(
      resendConfirmationCodeDto,
    );
  }

  @Post('request-password-reset')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ default: { ttl: 60_000, limit: 3 } })
  @ApiOperation({ summary: 'Send password reset code when account exists' })
  @ApiAcceptedResponse({ type: PasswordResetCodeSentResponseDto })
  requestPasswordReset(
    @Body() requestPasswordResetDto: RequestPasswordResetDto,
  ) {
    return this.passwordResetService.requestPasswordReset(
      requestPasswordResetDto,
    );
  }

  @Post('reset-password')
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @ApiOperation({ summary: 'Reset password by password reset code' })
  @ApiOkResponse({ type: PasswordResetCompletedResponseDto })
  resetPassword(@Body() resetPasswordDto: ResetPasswordDto) {
    return this.passwordResetService.resetPassword(resetPasswordDto);
  }

  @Post('refresh')
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @ApiCookieAuth('refresh-token')
  @ApiOperation({
    summary: 'Rotate refresh session and issue new access token',
  })
  @ApiOkResponse({ type: AuthSuccessResponseDto })
  async refresh(
    @Req() request: CookieRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    const authResponse = await this.authService.refresh(
      this.getRefreshTokenFromCookies(request),
    );

    return this.withRefreshCookie(response, authResponse);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @ApiCookieAuth('refresh-token')
  @ApiOperation({ summary: 'Revoke current refresh session and clear cookie' })
  @ApiNoContentResponse({ description: 'Refresh session revoked' })
  async logout(
    @Req() request: CookieRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.authService.logout(this.getRefreshTokenFromCookies(request));
    this.clearRefreshCookie(response);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Return current authenticated user' })
  @ApiOkResponse({ type: PublicUserDto })
  me(@Req() request: AuthenticatedRequest) {
    return this.authService.me(request.user.id);
  }

  private withRefreshCookie(
    response: Response,
    authResponse:
      AuthResponseWithRefreshToken | EmailVerificationRequiredResponse,
  ) {
    if (!('refreshToken' in authResponse)) {
      return authResponse;
    }

    const { refreshToken, ...publicAuthResponse } = authResponse;

    this.setRefreshCookie(
      response,
      refreshToken,
      authResponse.refreshTokenExpiresAt,
    );

    return publicAuthResponse satisfies AuthResponse;
  }

  private getRefreshTokenFromCookies(request: CookieRequest) {
    const refreshToken = request.cookies?.[this.refreshTokenCookieName];

    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token is required');
    }

    return refreshToken;
  }

  private setRefreshCookie(
    response: Response,
    refreshToken: string,
    expiresAt: Date,
  ) {
    response.cookie(this.refreshTokenCookieName, refreshToken, {
      httpOnly: true,
      secure: this.useSecureCookies,
      sameSite: 'lax',
      path: this.refreshTokenCookiePath,
      maxAge: Math.max(expiresAt.getTime() - Date.now(), 0),
    });
  }

  private clearRefreshCookie(response: Response) {
    response.clearCookie(this.refreshTokenCookieName, {
      httpOnly: true,
      secure: this.useSecureCookies,
      sameSite: 'lax',
      path: this.refreshTokenCookiePath,
    });
  }
}
