// Отвечает за сборку модуля диаграмм.
import { Module } from '@nestjs/common';
import { ProjectsModule } from '../../core/projects/projects.module';
import { BlockPresetsModule } from './block-presets/block-presets.module';
import { DiagramsController } from './diagrams.controller';
import { DiagramsRepository } from './diagrams.repository';
import { DiagramsService } from './diagrams.service';
import { PublicDiagramsController } from './public-diagrams.controller';

@Module({
  imports: [ProjectsModule, BlockPresetsModule],
  controllers: [DiagramsController, PublicDiagramsController],
  providers: [DiagramsRepository, DiagramsService],
})
export class DiagramsModule {}
