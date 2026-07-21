// Собирает защищённые и публичные сценарии публикации диаграмм.

import { Module } from '@nestjs/common';
import { ProjectsModule } from '../../../core/projects/projects.module';
import { WorkspacesModule } from '../../../core/workspaces/workspaces.module';
import { DiagramCoreModule } from '../core/diagram-core.module';
import { PublicDiagramsController } from './public-diagrams.controller';
import { PublicationController } from './publication.controller';
import { PublishingService } from './publishing.service';
import { WorkspacePublicationsController } from './workspace-publications.controller';

@Module({
  imports: [ProjectsModule, WorkspacesModule, DiagramCoreModule],
  controllers: [
    PublicationController,
    PublicDiagramsController,
    WorkspacePublicationsController,
  ],
  providers: [PublishingService],
})
export class PublishingModule {}
