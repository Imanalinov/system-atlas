// Отвечает за сборку корневого backend модуля.
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module';
import { ProjectsModule } from './core/projects/projects.module';
import { WorkspaceInvitationsModule } from './core/workspace-invitations/workspace-invitations.module';
import { WorkspacesModule } from './core/workspaces/workspaces.module';
import { BlockPresetsModule } from './directions/diagrams/block-presets/block-presets.module';
import { DiagramsModule } from './directions/diagrams/diagrams.module';
import { HealthController } from './health.controller';

@Module({
  imports: [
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
  ],
})
export class AppModule {}
