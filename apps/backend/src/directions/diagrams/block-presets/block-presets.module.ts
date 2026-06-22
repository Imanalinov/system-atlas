// Отвечает за сборку модуля пресетов блоков.
import { Module } from '@nestjs/common';
import { WorkspacesModule } from '../../../core/workspaces/workspaces.module';
import { BlockPresetsController } from './block-presets.controller';
import { BlockPresetsRepository } from './block-presets.repository';
import { BlockPresetsService } from './block-presets.service';

@Module({
  imports: [WorkspacesModule],
  controllers: [BlockPresetsController],
  providers: [BlockPresetsRepository, BlockPresetsService],
  exports: [BlockPresetsService],
})
export class BlockPresetsModule {}
