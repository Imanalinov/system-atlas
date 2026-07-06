// Отвечает за доступ к приглашениям workspace через Prisma.
import { Injectable } from '@nestjs/common';
import { WorkspaceRole } from '../../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class WorkspaceInvitationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Создаёт приглашение, атомарно удаляя прежние pending-приглашения того же email.
  createReplacingPending(data: {
    workspaceId: string;
    email: string;
    role: WorkspaceRole;
    tokenHash: string;
    expiresAt: Date;
    invitedById: string;
  }) {
    return this.prisma.$transaction(async (transaction) => {
      await transaction.workspaceInvitation.deleteMany({
        where: {
          workspaceId: data.workspaceId,
          email: data.email,
          acceptedAt: null,
        },
      });

      return transaction.workspaceInvitation.create({
        data,
        select: this.publicInvitationSelect(),
      });
    });
  }

  findPendingForWorkspace(workspaceId: string) {
    return this.prisma.workspaceInvitation.findMany({
      where: {
        workspaceId,
        acceptedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      select: this.publicInvitationSelect(),
    });
  }

  findPendingById(id: string) {
    return this.prisma.workspaceInvitation.findFirst({
      where: {
        id,
        acceptedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
    });
  }

  deletePending(id: string, workspaceId: string) {
    return this.prisma.workspaceInvitation.deleteMany({
      where: {
        id,
        workspaceId,
        acceptedAt: null,
      },
    });
  }

  accept(id: string, userId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const invitation = await transaction.workspaceInvitation.update({
        where: { id },
        data: {
          acceptedAt: new Date(),
        },
      });

      await transaction.workspaceMember.upsert({
        where: {
          workspaceId_userId: {
            workspaceId: invitation.workspaceId,
            userId,
          },
        },
        update: {},
        create: {
          workspaceId: invitation.workspaceId,
          userId,
          role: invitation.role,
        },
      });

      return invitation;
    });
  }

  private publicInvitationSelect() {
    return {
      id: true,
      workspaceId: true,
      email: true,
      role: true,
      expiresAt: true,
      acceptedAt: true,
      invitedById: true,
      createdAt: true,
    } satisfies Record<string, boolean>;
  }
}
