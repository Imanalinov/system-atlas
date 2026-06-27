// Отвечает за бизнес-операции с пресетами блоков и проверку доступа через workspace.
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BlockFieldType,
  WorkspaceRole,
} from '../../../../generated/prisma/enums';
import { WorkspacesService } from '../../../core/workspaces/workspaces.service';
import { buildUniqueKey } from './block-preset-key.util';
import {
  BlockPresetFieldInput,
  BlockPresetsRepository,
} from './block-presets.repository';
import { BlockPresetFieldDto } from './dto/block-preset-field.dto';
import { CreateBlockPresetDto } from './dto/create-block-preset.dto';
import { UpdateBlockPresetDto } from './dto/update-block-preset.dto';

// Создавать и менять пресеты могут роли, которые умеют создавать диаграммы.
const PRESET_EDITOR_ROLES = [
  WorkspaceRole.OWNER,
  WorkspaceRole.ADMIN,
  WorkspaceRole.MEMBER,
];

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

  // Помечает пресет избранным для текущего пользователя (per-user, идемпотентно).
  async addFavorite(workspaceId: string, presetId: string, userId: string) {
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

  async removeFavorite(workspaceId: string, presetId: string, userId: string) {
    await this.workspacesService.assertMembership(workspaceId, userId);

    await this.blockPresetsRepository.removeFavorite(userId, presetId);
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
    await this.workspacesService.assertAnyRole(
      workspaceId,
      userId,
      PRESET_EDITOR_ROLES,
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
      fields: this.buildFields(createBlockPresetDto.fields),
    });
  }

  async update(
    workspaceId: string,
    presetId: string,
    updateBlockPresetDto: UpdateBlockPresetDto,
    userId: string,
  ) {
    await this.workspacesService.assertAnyRole(
      workspaceId,
      userId,
      PRESET_EDITOR_ROLES,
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
        ? this.buildFields(updateBlockPresetDto.fields)
        : undefined,
    });
  }

  async remove(workspaceId: string, presetId: string, userId: string) {
    await this.workspacesService.assertAnyRole(
      workspaceId,
      userId,
      PRESET_EDITOR_ROLES,
    );

    await this.assertWorkspacePreset(presetId, workspaceId);

    await this.blockPresetsRepository.delete(presetId);
  }

  // Проверяет значения кастомных полей нод против схемы их пресетов (на сохранении диаграммы).
  async validateNodeFields(
    workspaceId: string,
    nodes: Array<{
      presetId?: string | null;
      fields?: Record<string, unknown> | null;
    }>,
  ) {
    const hasPreset = nodes.some((node) => node.presetId);
    if (!hasPreset) {
      return;
    }

    const presets =
      await this.blockPresetsRepository.findManyForWorkspace(workspaceId);
    const presetById = new Map(presets.map((preset) => [preset.id, preset]));

    for (const node of nodes) {
      if (!node.presetId) {
        continue;
      }

      const preset = presetById.get(node.presetId);
      if (!preset) {
        throw new BadRequestException(
          `Unknown or inaccessible block preset: ${node.presetId}`,
        );
      }

      const values = node.fields ?? {};
      for (const field of preset.fields) {
        const value = values[field.key];
        const isEmpty =
          value === undefined ||
          value === null ||
          (typeof value === 'string' && value.trim() === '');

        if (field.isRequired && isEmpty) {
          throw new BadRequestException(`Field "${field.label}" is required`);
        }

        if (!isEmpty) {
          this.assertFieldValueType(field.label, field.type, field.options, value);
        }
      }
    }
  }

  private assertFieldValueType(
    label: string,
    type: BlockFieldType,
    options: unknown,
    value: unknown,
  ) {
    switch (type) {
      case BlockFieldType.NUMBER:
        if (typeof value !== 'number' || !Number.isFinite(value)) {
          throw new BadRequestException(`Field "${label}" must be a number`);
        }
        break;
      case BlockFieldType.BOOLEAN:
        if (typeof value !== 'boolean') {
          throw new BadRequestException(`Field "${label}" must be a boolean`);
        }
        break;
      case BlockFieldType.SELECT: {
        const allowed = Array.isArray(options) ? (options as string[]) : [];
        if (typeof value !== 'string' || !allowed.includes(value)) {
          throw new BadRequestException(
            `Field "${label}" must be one of: ${allowed.join(', ')}`,
          );
        }
        break;
      }
      default:
        if (typeof value !== 'string') {
          throw new BadRequestException(`Field "${label}" must be text`);
        }
    }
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

  // Нормализует поля из DTO: проставляет уникальные key, порядок и фильтрует options не-SELECT полей.
  private buildFields(
    fields?: BlockPresetFieldDto[],
  ): BlockPresetFieldInput[] {
    if (!fields) {
      return [];
    }

    const usedKeys: string[] = [];

    return fields.map((field, index) => {
      const key = buildUniqueKey(field.label, usedKeys);
      usedKeys.push(key);

      const type = field.type ?? BlockFieldType.TEXT;

      return {
        key,
        label: field.label.trim(),
        icon: field.icon?.trim() || null,
        type,
        options:
          type === BlockFieldType.SELECT ? (field.options ?? []) : undefined,
        isRequired: field.isRequired ?? false,
        order: index,
      };
    });
  }
}
