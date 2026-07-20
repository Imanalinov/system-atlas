// Собирает защищённые и публичные сценарии публикации диаграмм.

import { Module } from '@nestjs/common';
import { ProjectsModule } from '../../../core/projects/projects.module';
import { DiagramCoreModule } from '../core/diagram-core.module';
import { PublicDiagramsController } from './public-diagrams.controller';
import { PublicationController } from './publication.controller';
import { PublishingService } from './publishing.service';

@Module({
  imports: [ProjectsModule, DiagramCoreModule],
  controllers: [PublicationController, PublicDiagramsController],
  providers: [PublishingService],
})
export class PublishingModule {}
