// Отвечает за доступ к данным проектов через Prisma.
import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { ProjectType } from '../../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';
import { projectAccessWhere } from './project-access';

type DatabaseClient = PrismaService | Prisma.TransactionClient;

@Injectable()
export class ProjectsRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: {
    workspaceId: string;
    type: ProjectType;
    name: string;
    description?: string;
    createdById: string;
  }) {
    return this.prisma.project.create({
      data,
    });
  }

  countForWorkspace(workspaceId: string) {
    return this.prisma.project.count({
      where: { workspaceId },
    });
  }

  findManyForWorkspace(workspaceId: string, userId: string) {
    return this.prisma.project.findMany({
      where: { workspaceId, AND: [projectAccessWhere(userId)] },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  findByIdForUser(id: string, userId: string) {
    return this.prisma.project.findFirst({
      where: {
        id,
        AND: [projectAccessWhere(userId)],
      },
    });
  }

  // Проект вместе с ролью пользователя одним запросом — для проверок прав без
  // дополнительных обращений к workspace.
  async findByIdWithRole(id: string, userId: string) {
    const project = await this.prisma.project.findFirst({
      where: {
        id,
        AND: [projectAccessWhere(userId)],
      },
      include: {
        workspace: {
          select: {
            members: {
              where: { userId },
              select: { role: true },
            },
          },
        },
      },
    });

    if (!project) {
      return null;
    }

    const { workspace, ...rest } = project;
    return { ...rest, role: workspace.members[0]?.role };
  }

  update(id: string, data: { name?: string; description?: string }) {
    return this.prisma.project.update({
      where: { id },
      data,
    });
  }

  delete(id: string) {
    return this.prisma.project.delete({ where: { id } });
  }

  // Обновляет updatedAt проекта (последняя активность), не меняя остальных полей.
  touch(id: string, database: DatabaseClient = this.prisma) {
    return database.project.update({
      where: { id },
      data: { updatedAt: new Date() },
    });
  }
}
