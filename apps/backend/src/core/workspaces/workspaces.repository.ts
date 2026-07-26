// Отвечает за доступ к данным workspace через Prisma.
import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { WorkspaceRole } from '../../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';

type DatabaseClient = PrismaService | Prisma.TransactionClient;

@Injectable()
export class WorkspacesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createForOwner(data: { name: string; ownerId: string }) {
    const workspace = await this.prisma.workspace.create({
      data: {
        name: data.name,
        members: {
          create: {
            userId: data.ownerId,
            role: WorkspaceRole.OWNER,
          },
        },
      },
    });

    // Создатель всегда становится владельцем workspace (роль OWNER в members).
    return { ...workspace, role: WorkspaceRole.OWNER };
  }

  update(id: string, data: { name: string }) {
    return this.prisma.workspace.update({
      where: { id },
      data,
    });
  }

  delete(id: string) {
    return this.prisma.workspace.delete({
      where: { id },
    });
  }

  countForUser(userId: string) {
    return this.prisma.workspace.count({
      where: {
        members: {
          some: { userId },
        },
      },
    });
  }

  async findManyForUser(userId: string) {
    const workspaces = await this.prisma.workspace.findMany({
      where: {
        members: {
          some: { userId },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        members: {
          where: { userId },
          select: { role: true },
        },
      },
    });

    return workspaces.map(({ members, ...workspace }) => ({
      ...workspace,
      role: members[0]?.role,
    }));
  }

  async findByIdForUser(id: string, userId: string) {
    const workspace = await this.prisma.workspace.findFirst({
      where: {
        id,
        members: {
          some: { userId },
        },
      },
      include: {
        members: {
          where: { userId },
          select: { role: true },
        },
      },
    });

    if (!workspace) {
      return null;
    }

    const { members, ...rest } = workspace;
    return { ...rest, role: members[0]?.role };
  }

  findMember(id: string, userId: string) {
    return this.prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId: id,
          userId,
        },
      },
    });
  }

  findMembers(workspaceId: string) {
    return this.prisma.workspaceMember.findMany({
      where: { workspaceId },
      include: {
        user: { select: { id: true, email: true, name: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  updateMemberRole(
    workspaceId: string,
    userId: string,
    role: WorkspaceRole,
    database: DatabaseClient = this.prisma,
  ) {
    return database.workspaceMember.update({
      where: { workspaceId_userId: { workspaceId, userId } },
      data: { role },
    });
  }

  deleteMember(
    workspaceId: string,
    userId: string,
    database: DatabaseClient = this.prisma,
  ) {
    return database.workspaceMember.delete({
      where: { workspaceId_userId: { workspaceId, userId } },
    });
  }
}
