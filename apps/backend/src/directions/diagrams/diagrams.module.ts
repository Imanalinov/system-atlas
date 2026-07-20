// Отвечает за сборку модуля диаграмм.
import { Module } from '@nestjs/common';
import { DiagramCoreModule } from './core/diagram-core.module';
import { PatternsModule } from './patterns/patterns.module';
import { PublishingModule } from './publishing/publishing.module';

@Module({
  imports: [DiagramCoreModule, PatternsModule, PublishingModule],
})
export class DiagramsModule {}
