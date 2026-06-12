// Отвечает за доступ к данным workspace через Prisma.
import { Injectable } from '@nestjs/common';
import { WorkspaceRole } from '../../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class WorkspacesRepository {
  constructor(private readonly prisma: PrismaService) {}

  createForOwner(data: { name: string; ownerId: string }) {
    return this.prisma.workspace.create({
      data: {
        name: data.name,
        ownerId: data.ownerId,
        members: {
          create: {
            userId: data.ownerId,
            role: WorkspaceRole.OWNER,
          },
        },
      },
    });
  }

  findManyForUser(userId: string) {
    return this.prisma.workspace.findMany({
      where: {
        members: {
          some: { userId },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  findByIdForUser(id: string, userId: string) {
    return this.prisma.workspace.findFirst({
      where: {
        id,
        members: {
          some: { userId },
        },
      },
    });
  }

  async isMember(id: string, userId: string) {
    const count = await this.prisma.workspaceMember.count({
      where: {
        workspaceId: id,
        userId,
      },
    });

    return count > 0;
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
}
