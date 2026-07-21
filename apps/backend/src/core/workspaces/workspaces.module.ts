// Отвечает за сборку workspace-модуля.
import { Module } from '@nestjs/common';
import { WorkspacesController } from './workspaces.controller';
import { WorkspacesRepository } from './workspaces.repository';
import { WorkspacesService } from './workspaces.service';
import { WorkspaceAccessController } from './workspace-access.controller';
import { WorkspaceAccessRepository } from './workspace-access.repository';
import { WorkspaceAccessService } from './workspace-access.service';

@Module({
  controllers: [WorkspacesController, WorkspaceAccessController],
  providers: [
    WorkspacesRepository,
    WorkspacesService,
    WorkspaceAccessRepository,
    WorkspaceAccessService,
  ],
  exports: [WorkspacesService],
})
export class WorkspacesModule {}
