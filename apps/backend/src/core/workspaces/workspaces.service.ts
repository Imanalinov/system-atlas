// Отвечает за бизнес-операции с workspace и проверку membership.
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { WorkspaceRole } from '../../../generated/prisma/enums';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { WorkspacesRepository } from './workspaces.repository';

@Injectable()
export class WorkspacesService {
  constructor(private readonly workspacesRepository: WorkspacesRepository) {}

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

  async assertMembership(id: string, userId: string) {
    const isMember = await this.workspacesRepository.isMember(id, userId);

    if (!isMember) {
      throw new NotFoundException('Workspace not found');
    }
  }

  async assertAnyRole(
    id: string,
    userId: string,
    allowedRoles: WorkspaceRole[],
  ) {
    const member = await this.workspacesRepository.findMember(id, userId);

    if (!member) {
      throw new NotFoundException('Workspace not found');
    }

    if (!allowedRoles.includes(member.role)) {
      throw new ForbiddenException('Insufficient workspace role');
    }
  }

  assertRole(id: string, userId: string, role: WorkspaceRole) {
    return this.assertAnyRole(id, userId, [role]);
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
    await this.assertAnyRole(id, actorId, [
      WorkspaceRole.OWNER,
      WorkspaceRole.ADMIN,
    ]);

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

    await this.workspacesRepository.updateMemberRole(id, targetUserId, role);
  }

  async removeMember(id: string, actorId: string, targetUserId: string) {
    await this.assertAnyRole(id, actorId, [
      WorkspaceRole.OWNER,
      WorkspaceRole.ADMIN,
    ]);

    const target = await this.workspacesRepository.findMember(id, targetUserId);
    if (!target) {
      throw new NotFoundException('Workspace member not found');
    }
    if (target.role === WorkspaceRole.OWNER) {
      throw new ForbiddenException('Cannot remove workspace owner');
    }

    await this.workspacesRepository.deleteMember(id, targetUserId);
  }
}
