// Отвечает за доступ к приглашениям workspace через Prisma.
import { Injectable } from '@nestjs/common';
import { WorkspaceRole } from '../../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class WorkspaceInvitationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: {
    workspaceId: string;
    email: string;
    role: WorkspaceRole;
    tokenHash: string;
    expiresAt: Date;
    invitedById: string;
  }) {
    return this.prisma.workspaceInvitation.create({
      data,
      select: this.publicInvitationSelect(),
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

  findPendingForEmail(email: string) {
    return this.prisma.workspaceInvitation.findMany({
      where: {
        email,
        acceptedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
      orderBy: {
        createdAt: 'desc',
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
