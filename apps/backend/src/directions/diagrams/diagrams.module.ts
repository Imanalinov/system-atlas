// Отвечает за сборку модуля диаграмм.
import { Module } from '@nestjs/common';
import { ProjectsModule } from '../../core/projects/projects.module';
import { DiagramsController } from './diagrams.controller';
import { DiagramsRepository } from './diagrams.repository';
import { DiagramsService } from './diagrams.service';

@Module({
  imports: [ProjectsModule],
  controllers: [DiagramsController],
  providers: [DiagramsRepository, DiagramsService],
})
export class DiagramsModule {}
