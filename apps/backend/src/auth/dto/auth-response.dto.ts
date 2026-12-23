// Описывает Swagger-схемы ответов auth API.
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PublicUserDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'user@example.com' })
  email: string;

  @ApiProperty({ example: 'Ada Lovelace' })
  name: string;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt: Date;

  @ApiPropertyOptional({ type: Date, format: 'date-time', nullable: true })
  lastSignedInAt?: Date | null;

  @ApiProperty({ example: true })
  isEmailVerified: boolean;
}

export class VerificationCodeResponseDto {
  @ApiProperty({ example: '123456' })
  code: string;

  @ApiProperty({ format: 'date-time' })
  expiresAt: Date;
}

export class VerificationSentResponseDto {
  @ApiProperty({ enum: ['verification_sent'], example: 'verification_sent' })
  status: 'verification_sent';

  @ApiProperty({ example: 'We sent a confirmation code.' })
  message: string;

  @ApiPropertyOptional({ type: VerificationCodeResponseDto })
  verificationCode?: VerificationCodeResponseDto;
}

export class EmailVerificationRequiredResponseDto {
  @ApiProperty({
    enum: ['email_verification_required'],
    example: 'email_verification_required',
  })
  status: 'email_verification_required';

  @ApiProperty({ example: 'We sent a confirmation code.' })
  message: string;

  @ApiProperty({ type: PublicUserDto })
  user: PublicUserDto;

  @ApiPropertyOptional({ type: VerificationCodeResponseDto })
  verificationCode?: VerificationCodeResponseDto;
}

export class AuthSuccessResponseDto {
  @ApiProperty({ example: 'jwt-access-token' })
  accessToken: string;

  @ApiProperty({ format: 'date-time' })
  refreshTokenExpiresAt: Date;

  @ApiProperty({ type: PublicUserDto })
  user: PublicUserDto;
}

export class PasswordResetCodeSentResponseDto {
  @ApiProperty({
    enum: ['password_reset_code_sent'],
    example: 'password_reset_code_sent',
  })
  status: 'password_reset_code_sent';

  @ApiProperty({
    example: 'If the account exists, we sent a password reset code.',
  })
  message: string;

  @ApiPropertyOptional({ type: VerificationCodeResponseDto })
  verificationCode?: VerificationCodeResponseDto;
}

export class PasswordResetCompletedResponseDto {
  @ApiProperty({
    enum: ['password_reset_completed'],
    example: 'password_reset_completed',
  })
  status: 'password_reset_completed';

  @ApiProperty({ example: 'Password updated.' })
  message: string;
}
