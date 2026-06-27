// Отвечает за доступ к данным пресетов блоков через Prisma.
import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/client';
import { BlockFieldType } from '../../../../generated/prisma/enums';
import { PrismaService } from '../../../prisma/prisma.service';

export type BlockPresetFieldInput = {
  key: string;
  label: string;
  icon?: string | null;
  type: BlockFieldType;
  options?: string[];
  isRequired: boolean;
  order: number;
};

type CreateBlockPresetInput = {
  workspaceId: string;
  categoryId?: string;
  key: string;
  name: string;
  icon: string;
  accent?: string;
  createdById: string;
  fields: BlockPresetFieldInput[];
};

type UpdateBlockPresetInput = {
  name?: string;
  icon?: string;
  accent?: string;
  categoryId?: string | null;
  fields?: BlockPresetFieldInput[];
};

const fieldsInclude = {
  fields: { orderBy: { order: 'asc' } },
} satisfies Prisma.BlockPresetInclude;

const toFieldCreate = (field: BlockPresetFieldInput) => ({
  key: field.key,
  label: field.label,
  icon: field.icon ?? null,
  type: field.type,
  options: field.options ?? Prisma.JsonNull,
  isRequired: field.isRequired,
  order: field.order,
});

@Injectable()
export class BlockPresetsRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Системные пресеты (workspaceId IS NULL) видны во всех workspace вместе с кастомными.
  findManyForWorkspace(workspaceId: string) {
    return this.prisma.blockPreset.findMany({
      where: {
        OR: [{ workspaceId }, { workspaceId: null }],
      },
      include: fieldsInclude,
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
    });
  }

  // Тот же список, но с пометкой isFavorite для конкретного пользователя.
  async findManyForWorkspaceWithFavorites(workspaceId: string, userId: string) {
    const presets = await this.prisma.blockPreset.findMany({
      where: {
        OR: [{ workspaceId }, { workspaceId: null }],
      },
      include: {
        ...fieldsInclude,
        favorites: { where: { userId }, select: { id: true } },
      },
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
    });

    return presets.map(({ favorites, ...preset }) => ({
      ...preset,
      isFavorite: favorites.length > 0,
    }));
  }

  // Пресет виден в workspace, если он системный (workspaceId null) или принадлежит ему.
  findVisibleInWorkspace(presetId: string, workspaceId: string) {
    return this.prisma.blockPreset.findFirst({
      where: {
        id: presetId,
        OR: [{ workspaceId }, { workspaceId: null }],
      },
      select: { id: true },
    });
  }

  // Идемпотентно помечает пресет избранным для пользователя.
  addFavorite(userId: string, presetId: string) {
    return this.prisma.blockPresetFavorite.upsert({
      where: { userId_presetId: { userId, presetId } },
      create: { userId, presetId },
      update: {},
    });
  }

  // Снимает пометку избранного; отсутствие записи не считается ошибкой.
  removeFavorite(userId: string, presetId: string) {
    return this.prisma.blockPresetFavorite.deleteMany({
      where: { userId, presetId },
    });
  }

  // Ищет только кастомный пресет workspace — системные (workspaceId null) сюда не попадают.
  findByIdForWorkspace(id: string, workspaceId: string) {
    return this.prisma.blockPreset.findFirst({
      where: { id, workspaceId },
      include: fieldsInclude,
    });
  }

  async listWorkspaceKeys(workspaceId: string) {
    const presets = await this.prisma.blockPreset.findMany({
      where: { workspaceId },
      select: { key: true },
    });

    return presets.map((preset) => preset.key);
  }

  create(input: CreateBlockPresetInput) {
    return this.prisma.blockPreset.create({
      data: {
        workspaceId: input.workspaceId,
        categoryId: input.categoryId,
        key: input.key,
        name: input.name,
        icon: input.icon,
        accent: input.accent,
        createdById: input.createdById,
        fields: { create: input.fields.map(toFieldCreate) },
      },
      include: fieldsInclude,
    });
  }

  update(id: string, input: UpdateBlockPresetInput) {
    return this.prisma.$transaction(async (tx) => {
      await tx.blockPreset.update({
        where: { id },
        data: {
          name: input.name,
          icon: input.icon,
          accent: input.accent,
          // undefined — не трогаем; null — убираем из сегмента.
          categoryId: input.categoryId,
        },
      });

      if (input.fields) {
        await tx.blockPresetField.deleteMany({ where: { presetId: id } });
        for (const field of input.fields) {
          await tx.blockPresetField.create({
            data: { presetId: id, ...toFieldCreate(field) },
          });
        }
      }

      return tx.blockPreset.findUniqueOrThrow({
        where: { id },
        include: fieldsInclude,
      });
    });
  }

  delete(id: string) {
    return this.prisma.blockPreset.delete({ where: { id } });
  }

  // Системные категории (workspaceId IS NULL) видны во всех workspace вместе с кастомными.
  findCategoriesForWorkspace(workspaceId: string) {
    return this.prisma.blockPresetCategory.findMany({
      where: {
        OR: [{ workspaceId }, { workspaceId: null }],
      },
      orderBy: [{ isSystem: 'desc' }, { order: 'asc' }, { name: 'asc' }],
    });
  }

  // Категория доступна, если она системная (workspaceId null) или принадлежит этому workspace.
  categoryExistsForWorkspace(categoryId: string, workspaceId: string) {
    return this.prisma.blockPresetCategory.findFirst({
      where: {
        id: categoryId,
        OR: [{ workspaceId }, { workspaceId: null }],
      },
      select: { id: true },
    });
  }
}
