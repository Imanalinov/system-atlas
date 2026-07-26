// Отвечает за сборку корневого backend модуля.
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AllExceptionsFilter } from './common/logging/all-exceptions.filter';
import { LoggingModule } from './common/logging/logging.module';
import { validateEnv } from './config/env.validation';
import { AuthModule } from './auth/auth.module';
import { ProjectsModule } from './core/projects/projects.module';
import { SecurityAuditModule } from './core/security-audit/security-audit.module';
import { WorkspaceInvitationsModule } from './core/workspace-invitations/workspace-invitations.module';
import { WorkspacesModule } from './core/workspaces/workspaces.module';
import { BlockPresetsModule } from './directions/diagrams/block-presets/block-presets.module';
import { DiagramsModule } from './directions/diagrams/diagrams.module';
import { HealthController } from './health.controller';

@Module({
  imports: [
    // Глобальная конфигурация: единая точка чтения и валидации переменных окружения.
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),
    LoggingModule,
    SecurityAuditModule,
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: 120,
      },
    ]),
    AuthModule,
    WorkspacesModule,
    ProjectsModule,
    DiagramsModule,
    BlockPresetsModule,
    WorkspaceInvitationsModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
  ],
})
export class AppModule {}
