// Отвечает за сборку общих backend сервисов для feature-модулей.
import { Module } from '@nestjs/common';
import { EmailVerificationCodesModule } from './email-verification-codes/email-verification-codes.module';
import { RefreshSessionsModule } from './refresh-sessions/refresh-sessions.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [UsersModule, EmailVerificationCodesModule, RefreshSessionsModule],
  exports: [UsersModule, EmailVerificationCodesModule, RefreshSessionsModule],
})
export class CoreModule {}
