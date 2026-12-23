// Отвечает за каталог пресетов блоков: чтение и изменение с проверкой доступа через workspace.
import { Injectable, NotFoundException } from '@nestjs/common';
import { WorkspacesService } from '../../../core/workspaces/workspaces.service';
import { buildPresetFields } from './block-preset-fields.util';
import { buildUniqueKey } from './block-preset-key.util';
import { BlockPresetsRepository } from './block-presets.repository';
import { CreateBlockPresetDto } from './dto/create-block-preset.dto';
import { UpdateBlockPresetDto } from './dto/update-block-preset.dto';

@Injectable()
export class BlockPresetsService {
  constructor(
    private readonly blockPresetsRepository: BlockPresetsRepository,
    private readonly workspacesService: WorkspacesService,
  ) {}

  async findManyForWorkspace(workspaceId: string, userId: string) {
    await this.workspacesService.assertMembership(workspaceId, userId);

    return this.blockPresetsRepository.findManyForWorkspaceWithFavorites(
      workspaceId,
      userId,
    );
  }

  async findCategoriesForWorkspace(workspaceId: string, userId: string) {
    await this.workspacesService.assertMembership(workspaceId, userId);

    return this.blockPresetsRepository.findCategoriesForWorkspace(workspaceId);
  }

  async create(
    workspaceId: string,
    createBlockPresetDto: CreateBlockPresetDto,
    userId: string,
  ) {
    await this.workspacesService.assertAction(
      workspaceId,
      userId,
      'editBlockPresets',
    );

    const existingKeys =
      await this.blockPresetsRepository.listWorkspaceKeys(workspaceId);
    const key = buildUniqueKey(createBlockPresetDto.name, existingKeys);

    if (createBlockPresetDto.categoryId) {
      await this.assertCategoryAccessible(
        createBlockPresetDto.categoryId,
        workspaceId,
      );
    }

    return this.blockPresetsRepository.create({
      workspaceId,
      categoryId: createBlockPresetDto.categoryId,
      key,
      name: createBlockPresetDto.name.trim(),
      icon: createBlockPresetDto.icon.trim(),
      accent: createBlockPresetDto.accent?.trim(),
      createdById: userId,
      fields: buildPresetFields(createBlockPresetDto.fields),
    });
  }

  async update(
    workspaceId: string,
    presetId: string,
    updateBlockPresetDto: UpdateBlockPresetDto,
    userId: string,
  ) {
    await this.workspacesService.assertAction(
      workspaceId,
      userId,
      'editBlockPresets',
    );

    // Системные пресеты имеют workspaceId = null и сюда не находятся — они read-only.
    await this.assertWorkspacePreset(presetId, workspaceId);

    if (updateBlockPresetDto.categoryId) {
      await this.assertCategoryAccessible(
        updateBlockPresetDto.categoryId,
        workspaceId,
      );
    }

    return this.blockPresetsRepository.update(presetId, {
      name: updateBlockPresetDto.name?.trim(),
      icon: updateBlockPresetDto.icon?.trim(),
      accent: updateBlockPresetDto.accent?.trim(),
      // undefined — не трогаем категорию; null — убираем из сегмента.
      categoryId:
        updateBlockPresetDto.categoryId === undefined
          ? undefined
          : updateBlockPresetDto.categoryId,
      fields: updateBlockPresetDto.fields
        ? buildPresetFields(updateBlockPresetDto.fields)
        : undefined,
    });
  }

  async remove(workspaceId: string, presetId: string, userId: string) {
    await this.workspacesService.assertAction(
      workspaceId,
      userId,
      'editBlockPresets',
    );

    await this.assertWorkspacePreset(presetId, workspaceId);

    await this.blockPresetsRepository.delete(presetId);
  }

  private async assertCategoryAccessible(
    categoryId: string,
    workspaceId: string,
  ) {
    const category =
      await this.blockPresetsRepository.categoryExistsForWorkspace(
        categoryId,
        workspaceId,
      );

    if (!category) {
      throw new NotFoundException('Block preset category not found');
    }
  }

  private async assertWorkspacePreset(presetId: string, workspaceId: string) {
    const preset = await this.blockPresetsRepository.findByIdForWorkspace(
      presetId,
      workspaceId,
    );

    if (!preset) {
      throw new NotFoundException('Block preset not found');
    }

    return preset;
  }
}
