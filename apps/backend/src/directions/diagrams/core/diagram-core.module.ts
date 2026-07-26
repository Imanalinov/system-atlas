// Собирает канонический CRUD диаграмм и экспортирует его внутренний контракт подмодулям направления.

import { Module } from '@nestjs/common';
import { ProjectsModule } from '../../../core/projects/projects.module';
import { WorkspacesModule } from '../../../core/workspaces/workspaces.module';
import { BlockPresetsModule } from '../block-presets/block-presets.module';
import { DiagramsController } from './diagrams.controller';
import { DiagramsRepository } from './diagrams.repository';
import { DiagramsService } from './diagrams.service';

@Module({
  imports: [ProjectsModule, WorkspacesModule, BlockPresetsModule],
  controllers: [DiagramsController],
  providers: [DiagramsRepository, DiagramsService],
  exports: [DiagramsRepository, DiagramsService],
})
export class DiagramCoreModule {}
