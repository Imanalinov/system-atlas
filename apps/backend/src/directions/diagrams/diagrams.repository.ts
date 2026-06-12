// Отвечает за доступ к данным диаграмм через Prisma.
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DiagramsRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: { projectId: string; name: string; description?: string }) {
    return this.prisma.diagram.create({
      data,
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
