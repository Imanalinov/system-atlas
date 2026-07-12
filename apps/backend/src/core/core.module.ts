// Отвечает за сборку общих backend сервисов для feature-модулей.
import { Module } from '@nestjs/common';
import { EmailSenderModule } from './email-sender/email-sender.module';
import { EmailVerificationCodesModule } from './email-verification-codes/email-verification-codes.module';
import { RefreshSessionsModule } from './refresh-sessions/refresh-sessions.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    UsersModule,
    EmailSenderModule,
    EmailVerificationCodesModule,
    RefreshSessionsModule,
  ],
  exports: [
    UsersModule,
    EmailSenderModule,
    EmailVerificationCodesModule,
    RefreshSessionsModule,
  ],
})
export class CoreModule {}
