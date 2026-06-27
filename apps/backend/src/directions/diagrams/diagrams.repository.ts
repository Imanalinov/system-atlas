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

  // Полная замена контента: client-id узлов ремапятся в uuid внутри одной транзакции.
  replaceContent(diagramId: string, input: ReplaceContentInput) {
    return this.prisma.$transaction(async (tx) => {
      const diagramData: Prisma.DiagramUpdateInput = {};
      if (input.name !== undefined) {
        diagramData.name = input.name;
      }
      if (input.previewImage !== undefined) {
        diagramData.previewImage = input.previewImage;
      }
      if (Object.keys(diagramData).length > 0) {
        await tx.diagram.update({
          where: { id: diagramId },
          data: diagramData,
        });
      }

      await tx.diagramEdge.deleteMany({ where: { diagramId } });
      await tx.diagramNode.deleteMany({ where: { diagramId } });

      const clientIdToDbId = new Map<string, string>();
      for (const node of input.nodes) {
        const created = await tx.diagramNode.create({
          data: {
            diagramId,
            presetId: node.presetId,
            type: node.type,
            title: node.title,
            description: node.description,
            positionX: node.positionX,
            positionY: node.positionY,
            metadata: toJson(node.metadata),
          },
        });
        clientIdToDbId.set(node.id, created.id);
      }

      for (const edge of input.edges) {
        const sourceNodeId = clientIdToDbId.get(edge.sourceNodeId);
        const targetNodeId = clientIdToDbId.get(edge.targetNodeId);
        if (!sourceNodeId || !targetNodeId) {
          continue;
        }
        await tx.diagramEdge.create({
          data: {
            diagramId,
            sourceNodeId,
            targetNodeId,
            label: edge.label,
            metadata: toJson(edge.metadata),
          },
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
}
