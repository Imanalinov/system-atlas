// Проверяет значения полей блоков диаграммы против схемы их пресетов.
import { BadRequestException, Injectable } from '@nestjs/common';
import { BlockFieldType } from '../../../../generated/prisma/enums';
import { BlockPresetsRepository } from './block-presets.repository';

@Injectable()
export class BlockPresetFieldsValidator {
  constructor(
    private readonly blockPresetsRepository: BlockPresetsRepository,
  ) {}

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

        if (!isEmpty) {
          this.assertFieldValueType(
            field.label,
            field.type,
            field.options,
            value,
          );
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
}
