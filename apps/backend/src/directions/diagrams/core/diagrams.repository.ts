// Подмодуль diagrams: Отвечает за доступ к данным диаграмм через Prisma.
import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/client';
import { ProjectType } from '../../../../generated/prisma/enums';
import { PrismaService } from '../../../prisma/prisma.service';
import { projectAccessWhere } from '../../../core/projects/project-access';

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

type DatabaseClient = PrismaService | Prisma.TransactionClient;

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
      data: {
        name,
        // Имя входит в сохраняемый контент, поэтому переименование двигает его версию.
        updatedAt: new Date(),
      },
    });
  }

  delete(diagramId: string) {
    return this.prisma.diagram.delete({
      where: { id: diagramId },
    });
  }

  publish(
    diagramId: string,
    publicId: string,
    database: DatabaseClient = this.prisma,
  ) {
    return database.diagram.update({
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
        publicShowTitle: true,
        publicAllowPanZoom: true,
        viewCount: true,
        lastViewedAt: true,
      },
    });
  }

  unpublish(diagramId: string, database: DatabaseClient = this.prisma) {
    return database.diagram.update({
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
        publicShowTitle: true,
        publicAllowPanZoom: true,
        viewCount: true,
        lastViewedAt: true,
      },
    });
  }

  updatePublicationSettings(
    diagramId: string,
    settings: { showTitle?: boolean; allowPanZoom?: boolean },
  ) {
    return this.prisma.diagram.update({
      where: { id: diagramId },
      data: {
        ...(settings.showTitle !== undefined
          ? { publicShowTitle: settings.showTitle }
          : {}),
        ...(settings.allowPanZoom !== undefined
          ? { publicAllowPanZoom: settings.allowPanZoom }
          : {}),
      },
      select: {
        publicationStatus: true,
        publicId: true,
        publishedAt: true,
        publicShowTitle: true,
        publicAllowPanZoom: true,
        viewCount: true,
        lastViewedAt: true,
      },
    });
  }

  findPublishedByPublicId(publicId: string, recordView: boolean) {
    return this.prisma.$transaction(async (tx) => {
      if (recordView) {
        const updated = await tx.diagram.updateMany({
          where: {
            publicId,
            publicationStatus: 'PUBLISHED',
            project: { type: ProjectType.DIAGRAM },
          },
          data: {
            viewCount: { increment: 1 },
            lastViewedAt: new Date(),
          },
        });
        if (updated.count !== 1) return null;
      }

      return tx.diagram.findFirst({
        where: {
          publicId,
          publicationStatus: 'PUBLISHED',
          project: { type: ProjectType.DIAGRAM },
        },
        select: {
          name: true,
          description: true,
          publicShowTitle: true,
          publicAllowPanZoom: true,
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
    });
  }

  findPublishedForWorkspace(workspaceId: string, userId: string) {
    return this.prisma.diagram.findMany({
      where: {
        publicationStatus: 'PUBLISHED',
        project: {
          workspaceId,
          type: ProjectType.DIAGRAM,
          AND: [projectAccessWhere(userId)],
        },
      },
      orderBy: { publishedAt: 'desc' },
      select: {
        id: true,
        projectId: true,
        name: true,
        publicationStatus: true,
        publicId: true,
        publishedAt: true,
        publicShowTitle: true,
        publicAllowPanZoom: true,
        viewCount: true,
        lastViewedAt: true,
        project: { select: { name: true } },
      },
    });
  }

  findManyForProject(projectId: string) {
    return this.prisma.diagram.findMany({
      where: {
        projectId,
        project: { type: ProjectType.DIAGRAM },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findProjectCardSummaries(workspaceId: string, userId: string) {
    const projects = await this.prisma.project.findMany({
      where: {
        workspaceId,
        type: ProjectType.DIAGRAM,
        AND: [projectAccessWhere(userId)],
      },
      select: {
        id: true,
        _count: {
          select: {
            diagrams: true,
          },
        },
        diagrams: {
          orderBy: {
            createdAt: 'desc',
          },
          take: 1,
          select: {
            previewImage: true,
          },
        },
      },
    });

    return projects.map((project) => ({
      projectId: project.id,
      previewImage: project.diagrams[0]?.previewImage ?? null,
      itemCount: project._count.diagrams,
    }));
  }

  findByIdForUser(id: string, userId: string) {
    return this.prisma.diagram.findFirst({
      where: {
        id,
        project: {
          type: ProjectType.DIAGRAM,
          AND: [projectAccessWhere(userId)],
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
          type: ProjectType.DIAGRAM,
          AND: [projectAccessWhere(userId)],
        },
      },
      select: {
        id: true,
        projectId: true,
        updatedAt: true,
        publicationStatus: true,
        publicId: true,
        publishedAt: true,
        publicShowTitle: true,
        publicAllowPanZoom: true,
        viewCount: true,
        lastViewedAt: true,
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
      publicShowTitle: diagram.publicShowTitle,
      publicAllowPanZoom: diagram.publicAllowPanZoom,
      viewCount: diagram.viewCount,
      lastViewedAt: diagram.lastViewedAt,
      workspaceId: diagram.project.workspaceId,
      role: diagram.project.workspace.members[0]?.role,
    };
  }
}
