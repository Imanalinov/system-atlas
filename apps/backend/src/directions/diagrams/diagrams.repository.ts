// Отвечает за доступ к данным диаграмм через Prisma.
import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { DiagramTemplate } from './templates/diagram-templates';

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

  createFromTemplate(data: {
    projectId: string;
    name: string;
    description?: string;
    template: DiagramTemplate;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const diagram = await tx.diagram.create({
        data: {
          projectId: data.projectId,
          name: data.name,
          description: data.description,
        },
      });
      const nodeIds = new Map<string, string>();

      for (const node of data.template.nodes) {
        const created = await tx.diagramNode.create({
          data: {
            diagramId: diagram.id,
            presetId: node.presetId,
            type: node.type,
            title: node.title,
            description: node.description,
            positionX: node.positionX,
            positionY: node.positionY,
            metadata: toJson(node.metadata),
          },
          select: { id: true },
        });
        nodeIds.set(node.key, created.id);
      }

      for (const edge of data.template.edges) {
        const sourceNodeId = nodeIds.get(edge.source);
        const targetNodeId = nodeIds.get(edge.target);
        if (!sourceNodeId || !targetNodeId) {
          throw new Error(
            `Invalid diagram template edge: ${edge.source} -> ${edge.target}`,
          );
        }
        await tx.diagramEdge.create({
          data: {
            diagramId: diagram.id,
            sourceNodeId,
            targetNodeId,
            label: edge.label,
            metadata: toJson(edge.metadata),
          },
        });
      }

      await tx.diagramCanvasLayout.create({
        data: {
          diagramId: diagram.id,
          ...data.template.layout,
          metadata: {
            templateKey: data.template.key,
            templateVersion: data.template.version,
          },
        },
      });

      return diagram;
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

  publish(diagramId: string, publicId: string) {
    return this.prisma.diagram.update({
      where: { id: diagramId },
      data: {
        publicationStatus: 'PUBLISHED',
        publicId,
        publishedAt: new Date(),
      },
      select: {
        publicationStatus: true,
        publicId: true,
        publishedAt: true,
      },
    });
  }

  unpublish(diagramId: string) {
    return this.prisma.diagram.update({
      where: { id: diagramId },
      data: {
        publicationStatus: 'DRAFT',
        publicId: null,
        publishedAt: null,
      },
      select: {
        publicationStatus: true,
        publicId: true,
        publishedAt: true,
      },
    });
  }

  findPublishedByPublicId(publicId: string) {
    return this.prisma.diagram.findFirst({
      where: {
        publicId,
        publicationStatus: 'PUBLISHED',
      },
      select: {
        name: true,
        description: true,
        nodes: {
          select: {
            id: true,
            presetId: true,
            type: true,
            title: true,
            description: true,
            positionX: true,
            positionY: true,
            metadata: true,
            preset: {
              select: {
                icon: true,
                accent: true,
              },
            },
          },
        },
        edges: {
          select: {
            id: true,
            sourceNodeId: true,
            targetNodeId: true,
            label: true,
            metadata: true,
          },
        },
      },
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
        publicationStatus: true,
        publicId: true,
        publishedAt: true,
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
      publicationStatus: diagram.publicationStatus,
      publicId: diagram.publicId,
      publishedAt: diagram.publishedAt,
      workspaceId: diagram.project.workspaceId,
      role: diagram.project.workspace.members[0]?.role,
    };
  }
}
