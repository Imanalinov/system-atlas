// Отвечает за сборку модуля приглашений в workspace.
import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { WorkspacesModule } from '../workspaces/workspaces.module';
import { WorkspaceInvitationsController } from './workspace-invitations.controller';
import { WorkspaceInvitationsRepository } from './workspace-invitations.repository';
import { WorkspaceInvitationsService } from './workspace-invitations.service';

@Module({
  imports: [UsersModule, WorkspacesModule],
  controllers: [WorkspaceInvitationsController],
  providers: [WorkspaceInvitationsRepository, WorkspaceInvitationsService],
})
export class WorkspaceInvitationsModule {}
