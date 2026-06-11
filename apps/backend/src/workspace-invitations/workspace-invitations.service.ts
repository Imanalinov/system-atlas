// Отвечает за бизнес-операции приглашений в workspace.
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import * as bcrypt from 'bcrypt';
import { WorkspaceRole } from '../../generated/prisma/enums';
import { UsersService } from '../core/users/users.service';
import { WorkspacesService } from '../workspaces/workspaces.service';
import { AcceptWorkspaceInvitationDto } from './dto/accept-workspace-invitation.dto';
import { CreateWorkspaceInvitationDto } from './dto/create-workspace-invitation.dto';
import { WorkspaceInvitationsRepository } from './workspace-invitations.repository';

@Injectable()
export class WorkspaceInvitationsService {
  private readonly inviteTokenHashSaltRounds = 10;
  private readonly inviteTtlDays = 7;

  constructor(
    private readonly workspaceInvitationsRepository: WorkspaceInvitationsRepository,
    private readonly workspacesService: WorkspacesService,
    private readonly usersService: UsersService,
  ) {}

  async create(
    workspaceId: string,
    createInvitationDto: CreateWorkspaceInvitationDto,
    invitedById: string,
  ) {
    await this.workspacesService.assertAnyRole(workspaceId, invitedById, [
      WorkspaceRole.OWNER,
      WorkspaceRole.ADMIN,
    ]);

    if (createInvitationDto.role === WorkspaceRole.OWNER) {
      throw new BadRequestException('Cannot invite workspace owner');
    }

    const inviteToken = this.generateInviteToken();
    const invitation = await this.workspaceInvitationsRepository.create({
      workspaceId,
      email: this.normalizeEmail(createInvitationDto.email),
      role: createInvitationDto.role,
      tokenHash: await bcrypt.hash(inviteToken, this.inviteTokenHashSaltRounds),
      expiresAt: this.buildExpiresAt(),
      invitedById,
    });

    return {
      ...invitation,
      inviteToken,
    };
  }

  async findPendingForWorkspace(workspaceId: string, userId: string) {
    await this.workspacesService.assertAnyRole(workspaceId, userId, [
      WorkspaceRole.OWNER,
      WorkspaceRole.ADMIN,
    ]);

    return this.workspaceInvitationsRepository.findPendingForWorkspace(
      workspaceId,
    );
  }

  async accept(
    acceptInvitationDto: AcceptWorkspaceInvitationDto,
    userId: string,
  ) {
    const user = await this.usersService.findById(userId);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const invitations =
      await this.workspaceInvitationsRepository.findPendingForEmail(user.email);

    for (const invitation of invitations) {
      const isTokenValid = await bcrypt.compare(
        acceptInvitationDto.token,
        invitation.tokenHash,
      );

      if (isTokenValid) {
        const acceptedInvitation =
          await this.workspaceInvitationsRepository.accept(
            invitation.id,
            user.id,
          );

        return {
          status: 'workspace_invitation_accepted',
          workspaceId: acceptedInvitation.workspaceId,
          role: acceptedInvitation.role,
        };
      }
    }

    throw new BadRequestException('Invalid workspace invitation');
  }

  private generateInviteToken() {
    return randomBytes(32).toString('base64url');
  }

  private buildExpiresAt() {
    return new Date(Date.now() + this.inviteTtlDays * 24 * 60 * 60 * 1000);
  }

  private normalizeEmail(email: string) {
    return email.trim().toLowerCase();
  }
}
