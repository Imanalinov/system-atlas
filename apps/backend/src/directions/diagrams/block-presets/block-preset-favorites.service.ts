// Отвечает за избранные пресеты текущего пользователя.
import { Injectable, NotFoundException } from '@nestjs/common';
import { WorkspacesService } from '../../../core/workspaces/workspaces.service';
import { BlockPresetsRepository } from './block-presets.repository';

@Injectable()
export class BlockPresetFavoritesService {
  constructor(
    private readonly blockPresetsRepository: BlockPresetsRepository,
    private readonly workspacesService: WorkspacesService,
  ) {}

  // Помечает пресет избранным для текущего пользователя (per-user, идемпотентно).
  async add(workspaceId: string, presetId: string, userId: string) {
    await this.workspacesService.assertMembership(workspaceId, userId);

    const preset = await this.blockPresetsRepository.findVisibleInWorkspace(
      presetId,
      workspaceId,
    );
    if (!preset) {
      throw new NotFoundException('Block preset not found');
    }

    await this.blockPresetsRepository.addFavorite(userId, presetId);
  }

  async remove(workspaceId: string, presetId: string, userId: string) {
    await this.workspacesService.assertMembership(workspaceId, userId);

    await this.blockPresetsRepository.removeFavorite(userId, presetId);
  }
}
