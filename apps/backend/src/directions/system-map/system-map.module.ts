// Собирает минимальный независимый backend-модуль направления system-map.

import { Module } from '@nestjs/common';
import { ProjectsModule } from '../../core/projects/projects.module';
import { SystemMapController } from './system-map.controller';
import { SystemMapService } from './system-map.service';

@Module({
  imports: [ProjectsModule],
  controllers: [SystemMapController],
  providers: [SystemMapService],
})
export class SystemMapModule {}
