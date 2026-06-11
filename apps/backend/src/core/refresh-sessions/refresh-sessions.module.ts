// Отвечает за сборку модуля refresh-сессий пользователей.
import { Module } from '@nestjs/common';
import { RefreshSessionsRepository } from './refresh-sessions.repository';
import { RefreshSessionsService } from './refresh-sessions.service';

@Module({
  providers: [RefreshSessionsRepository, RefreshSessionsService],
  exports: [RefreshSessionsService],
})
export class RefreshSessionsModule {}
