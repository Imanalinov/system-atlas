// Отвечает за сборку модуля одноразовых email-кодов подтверждения.
import { Module } from '@nestjs/common';
import { EmailVerificationCodesRepository } from './email-verification-codes.repository';
import { EmailVerificationCodesService } from './email-verification-codes.service';

@Module({
  providers: [EmailVerificationCodesRepository, EmailVerificationCodesService],
  exports: [EmailVerificationCodesService],
})
export class EmailVerificationCodesModule {}
