// Отвечает за бизнес-операции с workspace и проверку прав через матрицу действий.
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  SecurityAuditAction,
  WorkspaceRole,
} from '../../../generated/prisma/enums';
import { SecurityAuditService } from '../security-audit/security-audit.service';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { UpdateWorkspaceDto } from './dto/update-workspace.dto';
import { canPerform, WorkspaceAction } from './workspace-permissions';
import { WorkspacesRepository } from './workspaces.repository';

@Injectable()
export class WorkspacesService {
  constructor(
    private readonly workspacesRepository: WorkspacesRepository,
    private readonly securityAuditService: SecurityAuditService,
  ) {}

  create(createWorkspaceDto: CreateWorkspaceDto, userId: string) {
    return this.workspacesRepository.createForOwner({
      name: createWorkspaceDto.name.trim(),
      ownerId: userId,
    });
  }

  findManyForUser(userId: string) {
    return this.workspacesRepository.findManyForUser(userId);
  }

  async findByIdForUser(id: string, userId: string) {
    const workspace = await this.workspacesRepository.findByIdForUser(
      id,
      userId,
    );

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    return workspace;
  }

  // Единая проверка права на действие: не-участник получает 404, участник без права — 403.
  async assertAction(id: string, userId: string, action: WorkspaceAction) {
    const member = await this.workspacesRepository.findMember(id, userId);

    if (!member) {
      throw new NotFoundException('Workspace not found');
    }

    if (!canPerform(member.role, action)) {
      throw new ForbiddenException('Insufficient workspace role');
    }

    return member.role;
  }

  assertMembership(id: string, userId: string) {
    return this.assertAction(id, userId, 'viewWorkspace');
  }

  findMember(id: string, userId: string) {
    return this.workspacesRepository.findMember(id, userId);
  }

  async rename(
    id: string,
    updateWorkspaceDto: UpdateWorkspaceDto,
    actorId: string,
  ) {
    const role = await this.assertAction(id, actorId, 'renameWorkspace');

    const workspace = await this.workspacesRepository.update(id, {
      name: updateWorkspaceDto.name.trim(),
    });

    return { ...workspace, role };
  }

  async remove(id: string, actorId: string) {
    await this.assertAction(id, actorId, 'deleteWorkspace');

    // Пользователь не может остаться без workspace: последний удалить нельзя.
    const workspaceCount =
      await this.workspacesRepository.countForUser(actorId);
    if (workspaceCount <= 1) {
      throw new BadRequestException('Cannot delete the last workspace');
    }

    await this.workspacesRepository.delete(id);
  }

  async findMembers(id: string, userId: string) {
    await this.assertMembership(id, userId);

    const members = await this.workspacesRepository.findMembers(id);

    return members.map((member) => ({
      userId: member.userId,
      email: member.user.email,
      name: member.user.name,
      role: member.role,
      createdAt: member.createdAt,
    }));
  }

  async updateMemberRole(
    id: string,
    actorId: string,
    targetUserId: string,
    role: WorkspaceRole,
  ) {
    await this.assertAction(id, actorId, 'manageMembers');

    if (role === WorkspaceRole.OWNER) {
      throw new ForbiddenException('Cannot assign OWNER role');
    }

    const target = await this.workspacesRepository.findMember(id, targetUserId);
    if (!target) {
      throw new NotFoundException('Workspace member not found');
    }
    if (target.role === WorkspaceRole.OWNER) {
      throw new ForbiddenException('Cannot change workspace owner role');
    }

    await this.securityAuditService.runWithAudit(
      {
        actorId,
        action: SecurityAuditAction.WORKSPACE_MEMBER_ROLE_CHANGED,
        workspaceId: id,
        resourceType: 'workspaceMember',
        resourceId: targetUserId,
        metadata: {
          previousRole: target.role,
          nextRole: role,
        },
      },
      (transaction) =>
        this.workspacesRepository.updateMemberRole(
          id,
          targetUserId,
          role,
          transaction,
        ),
    );
  }

  async removeMember(id: string, actorId: string, targetUserId: string) {
    await this.assertAction(id, actorId, 'manageMembers');

    const target = await this.workspacesRepository.findMember(id, targetUserId);
    if (!target) {
      throw new NotFoundException('Workspace member not found');
    }
    if (target.role === WorkspaceRole.OWNER) {
      throw new ForbiddenException('Cannot remove workspace owner');
    }

    await this.securityAuditService.runWithAudit(
      {
        actorId,
        action: SecurityAuditAction.WORKSPACE_MEMBER_REMOVED,
        workspaceId: id,
        resourceType: 'workspaceMember',
        resourceId: targetUserId,
        metadata: {
          removedRole: target.role,
        },
      },
      (transaction) =>
        this.workspacesRepository.deleteMember(id, targetUserId, transaction),
    );
  }
}
