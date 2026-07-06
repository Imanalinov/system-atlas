// Отвечает за доступ к данным диаграмм через Prisma.
import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

type ReplaceNodeInput = {
  id: string;
  presetId?: string;
  type: string;
  title: string;
  description?: string;
  positionX: number;
  positionY: number;
  metadata?: Record<string, unknown>;
};

type ReplaceEdgeInput = {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  label?: string;
  metadata?: Record<string, unknown>;
};

type ReplaceLayoutInput = {
  viewportX: number;
  viewportY: number;
  zoom: number;
  metadata?: Record<string, unknown>;
};

type ReplaceContentInput = {
  name?: string;
  previewImage?: string;
  // Optimistic lock: замена применяется, только если диаграмму не меняли после этой отметки.
  expectedUpdatedAt: Date;
  nodes: ReplaceNodeInput[];
  edges: ReplaceEdgeInput[];
  layout?: ReplaceLayoutInput;
};

const toJson = (value?: Record<string, unknown>) =>
  value === undefined ? undefined : (value as Prisma.InputJsonValue);

@Injectable()
export class DiagramsRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: { projectId: string; name: string; description?: string }) {
    return this.prisma.diagram.create({
      data,
    });
  }

  // Полная замена контента с сохранением client-generated id узлов и связей.
  // Возвращает false при конфликте версий (updatedAt не совпал) — 409 решает сервис.
  replaceContent(diagramId: string, input: ReplaceContentInput) {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.diagram.updateMany({
        where: {
          id: diagramId,
          updatedAt: input.expectedUpdatedAt,
        },
        data: {
          updatedAt: new Date(),
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.previewImage !== undefined
            ? { previewImage: input.previewImage }
            : {}),
        },
      });

      if (updated.count !== 1) {
        return false;
      }

      await tx.diagramEdge.deleteMany({ where: { diagramId } });
      await tx.diagramNode.deleteMany({ where: { diagramId } });

      if (input.nodes.length > 0) {
        await tx.diagramNode.createMany({
          data: input.nodes.map((node) => ({
            id: node.id,
            diagramId,
            presetId: node.presetId,
            type: node.type,
            title: node.title,
            description: node.description,
            positionX: node.positionX,
            positionY: node.positionY,
            metadata: toJson(node.metadata),
          })),
        });
      }

      if (input.edges.length > 0) {
        await tx.diagramEdge.createMany({
          data: input.edges.map((edge) => ({
            id: edge.id,
            diagramId,
            sourceNodeId: edge.sourceNodeId,
            targetNodeId: edge.targetNodeId,
            label: edge.label,
            metadata: toJson(edge.metadata),
          })),
        });
      }

      if (input.layout) {
        await tx.diagramCanvasLayout.upsert({
          where: { diagramId },
          create: {
            diagramId,
            viewportX: input.layout.viewportX,
            viewportY: input.layout.viewportY,
            zoom: input.layout.zoom,
            metadata: toJson(input.layout.metadata),
          },
          update: {
            viewportX: input.layout.viewportX,
            viewportY: input.layout.viewportY,
            zoom: input.layout.zoom,
            metadata: toJson(input.layout.metadata),
          },
        });
      }

      return true;
    });
  }

  rename(diagramId: string, name: string) {
    return this.prisma.diagram.update({
      where: { id: diagramId },
      data: { name },
    });
  }

  delete(diagramId: string) {
    return this.prisma.diagram.delete({
      where: { id: diagramId },
    });
  }

  findManyForProject(projectId: string) {
    return this.prisma.diagram.findMany({
      where: { projectId },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  findByIdForUser(id: string, userId: string) {
    return this.prisma.diagram.findFirst({
      where: {
        id,
        project: {
          workspace: {
            members: {
              some: { userId },
            },
          },
        },
      },
      include: {
        layout: true,
        nodes: true,
        edges: true,
      },
    });
  }

  // Мета диаграммы + workspace и роль пользователя одним запросом — для проверок
  // прав в мутациях без загрузки узлов/рёбер и без дополнительных обращений.
  async findAccessById(id: string, userId: string) {
    const diagram = await this.prisma.diagram.findFirst({
      where: {
        id,
        project: {
          workspace: {
            members: {
              some: { userId },
            },
          },
        },
      },
      select: {
        id: true,
        projectId: true,
        updatedAt: true,
        project: {
          select: {
            workspaceId: true,
            workspace: {
              select: {
                members: {
                  where: { userId },
                  select: { role: true },
                },
              },
            },
          },
        },
      },
    });

    if (!diagram) {
      return null;
    }

    return {
      id: diagram.id,
      projectId: diagram.projectId,
      updatedAt: diagram.updatedAt,
      workspaceId: diagram.project.workspaceId,
      role: diagram.project.workspace.members[0]?.role,
    };
  }
}
