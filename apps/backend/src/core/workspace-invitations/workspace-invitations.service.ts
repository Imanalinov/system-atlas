// Отвечает за бизнес-операции приглашений в workspace.
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import * as bcrypt from 'bcrypt';
import { WorkspaceRole } from '../../../generated/prisma/enums';
import { UsersService } from '../users/users.service';
import { WorkspacesService } from '../workspaces/workspaces.service';
import { AcceptWorkspaceInvitationDto } from './dto/accept-workspace-invitation.dto';
import { CreateWorkspaceInvitationDto } from './dto/create-workspace-invitation.dto';
import { WorkspaceInvitationsRepository } from './workspace-invitations.repository';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
    await this.workspacesService.assertAction(
      workspaceId,
      invitedById,
      'manageInvitations',
    );

    if (createInvitationDto.role === WorkspaceRole.OWNER) {
      throw new BadRequestException('Cannot invite workspace owner');
    }

    const inviteSecret = this.generateInviteSecret();
    // Повторное приглашение того же email отзывает прежние pending-приглашения,
    // чтобы не копились параллельные действующие токены.
    const invitation =
      await this.workspaceInvitationsRepository.createReplacingPending({
        workspaceId,
        email: this.normalizeEmail(createInvitationDto.email),
        role: createInvitationDto.role,
        tokenHash: await bcrypt.hash(
          inviteSecret,
          this.inviteTokenHashSaltRounds,
        ),
        expiresAt: this.buildExpiresAt(),
        invitedById,
      });

    return {
      ...invitation,
      // Токен несёт id приглашения: accept находит запись за один запрос без перебора.
      inviteToken: this.buildInviteToken(invitation.id, inviteSecret),
    };
  }

  async findPendingForWorkspace(workspaceId: string, userId: string) {
    await this.workspacesService.assertAction(
      workspaceId,
      userId,
      'manageInvitations',
    );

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

    const parsedToken = this.parseInviteToken(acceptInvitationDto.token);
    const invitation = await this.workspaceInvitationsRepository.findPendingById(
      parsedToken.invitationId,
    );

    // Приглашение привязано к email: принять его может только владелец этого email.
    if (!invitation || invitation.email !== this.normalizeEmail(user.email)) {
      throw new BadRequestException('Invalid workspace invitation');
    }

    const isTokenValid = await bcrypt.compare(
      parsedToken.secret,
      invitation.tokenHash,
    );

    if (!isTokenValid) {
      throw new BadRequestException('Invalid workspace invitation');
    }

    const acceptedInvitation = await this.workspaceInvitationsRepository.accept(
      invitation.id,
      user.id,
    );

    return {
      status: 'workspace_invitation_accepted',
      workspaceId: acceptedInvitation.workspaceId,
      role: acceptedInvitation.role,
    };
  }

  async revoke(workspaceId: string, invitationId: string, userId: string) {
    await this.workspacesService.assertAction(
      workspaceId,
      userId,
      'manageInvitations',
    );

    const deleted = await this.workspaceInvitationsRepository.deletePending(
      invitationId,
      workspaceId,
    );

    if (deleted.count !== 1) {
      throw new NotFoundException('Workspace invitation not found');
    }
  }

  private buildInviteToken(invitationId: string, secret: string) {
    return `${invitationId}.${secret}`;
  }

  private parseInviteToken(token: string) {
    const parts = token.split('.');

    if (
      parts.length !== 2 ||
      !UUID_PATTERN.test(parts[0]) ||
      !parts[1]
    ) {
      throw new BadRequestException('Invalid workspace invitation');
    }

    return {
      invitationId: parts[0],
      secret: parts[1],
    };
  }

  private generateInviteSecret() {
    return randomBytes(32).toString('base64url');
  }

  private buildExpiresAt() {
    return new Date(Date.now() + this.inviteTtlDays * 24 * 60 * 60 * 1000);
  }

  private normalizeEmail(email: string) {
    return email.trim().toLowerCase();
  }
}
