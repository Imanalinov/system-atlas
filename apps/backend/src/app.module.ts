// Отвечает за сборку корневого backend модуля.
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module';
import { DiagramsModule } from './diagrams/diagrams.module';
import { HealthController } from './health.controller';
import { ProjectsModule } from './projects/projects.module';
import { WorkspaceInvitationsModule } from './workspace-invitations/workspace-invitations.module';
import { WorkspacesModule } from './workspaces/workspaces.module';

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
