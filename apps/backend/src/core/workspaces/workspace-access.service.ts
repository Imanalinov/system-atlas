// Управляет группами и project access, проверяя workspace scope и роль владельца/админа.

import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ProjectAccessMode,
  SecurityAuditAction,
  WorkspaceDefaultProjectAccess,
} from '../../../generated/prisma/enums';
import { isUniqueConstraintViolation } from '../../common/database/unique-constraint';
import { SecurityAuditService } from '../security-audit/security-audit.service';
import { WorkspacesService } from './workspaces.service';
import { WorkspaceAccessRepository } from './workspace-access.repository';

// Имя группы уникально в workspace; решает индекс базы, а не предварительная проверка.
const rethrowGroupNameConflict = (error: unknown): never => {
  if (isUniqueConstraintViolation(error)) {
    throw new ConflictException(
      'Workspace group with this name already exists',
    );
  }
  throw error;
};

@Injectable()
export class WorkspaceAccessService {
  constructor(
    private readonly repository: WorkspaceAccessRepository,
    private readonly workspacesService: WorkspacesService,
    private readonly securityAuditService: SecurityAuditService,
  ) {}

  async updateDefault(
    workspaceId: string,
    actorId: string,
    value: WorkspaceDefaultProjectAccess,
  ) {
    await this.workspacesService.assertAction(
      workspaceId,
      actorId,
      'manageProjectAccess',
    );
    return this.securityAuditService.runWithAudit(
      {
        actorId,
        action: SecurityAuditAction.WORKSPACE_PROJECT_ACCESS_DEFAULT_CHANGED,
        workspaceId,
        resourceType: 'workspace',
        resourceId: workspaceId,
        metadata: { nextAccess: value },
      },
      (transaction) =>
        this.repository.updateDefault(workspaceId, value, transaction),
    );
  }

  async findOverview(workspaceId: string, actorId: string) {
    await this.workspacesService.assertAction(
      workspaceId,
      actorId,
      'manageProjectAccess',
    );
    const overview = await this.repository.findOverview(workspaceId);
    if (!overview) throw new NotFoundException('Workspace not found');
    return {
      defaultProjectAccess: overview.defaultProjectAccess,
      groups: overview.groups.map((group) => ({
        id: group.id,
        name: group.name,
        memberIds: group.members.map((member) => member.userId),
      })),
      projects: overview.projects.map((project) => ({
        id: project.id,
        name: project.name,
        accessMode: project.accessMode,
        directMemberIds: project.memberAccesses.map((item) => item.userId),
        groupIds: project.groupAccesses.map((item) => item.groupId),
      })),
    };
  }

  async createGroup(workspaceId: string, actorId: string, name: string) {
    await this.workspacesService.assertAction(
      workspaceId,
      actorId,
      'manageGroups',
    );
    const group = await this.securityAuditService
      .runWithAudit(
        (createdGroup: { id: string }) => ({
          actorId,
          action: SecurityAuditAction.WORKSPACE_GROUP_CREATED,
          workspaceId,
          resourceType: 'workspaceGroup',
          resourceId: createdGroup.id,
          metadata: null,
        }),
        (transaction) =>
          this.repository.createGroup(workspaceId, name.trim(), transaction),
      )
      .catch(rethrowGroupNameConflict);
    return { ...group, memberIds: [] };
  }

  async updateGroup(
    workspaceId: string,
    groupId: string,
    actorId: string,
    name: string,
  ) {
    await this.assertGroup(workspaceId, groupId, actorId);
    const { members, ...group } = await this.securityAuditService
      .runWithAudit(
        {
          actorId,
          action: SecurityAuditAction.WORKSPACE_GROUP_UPDATED,
          workspaceId,
          resourceType: 'workspaceGroup',
          resourceId: groupId,
          metadata: null,
        },
        (transaction) =>
          this.repository.updateGroup(groupId, name.trim(), transaction),
      )
      .catch(rethrowGroupNameConflict);
    return { ...group, memberIds: members.map((member) => member.userId) };
  }

  async deleteGroup(workspaceId: string, groupId: string, actorId: string) {
    await this.assertGroup(workspaceId, groupId, actorId);
    await this.securityAuditService.runWithAudit(
      {
        actorId,
        action: SecurityAuditAction.WORKSPACE_GROUP_DELETED,
        workspaceId,
        resourceType: 'workspaceGroup',
        resourceId: groupId,
        metadata: null,
      },
      (transaction) => this.repository.deleteGroup(groupId, transaction),
    );
  }

  async addGroupMember(
    workspaceId: string,
    groupId: string,
    userId: string,
    actorId: string,
  ) {
    await this.assertGroup(workspaceId, groupId, actorId);
    const member = await this.workspacesService.findMember(workspaceId, userId);
    if (!member) throw new NotFoundException('Workspace member not found');
    await this.securityAuditService.runWithAudit(
      {
        actorId,
        action: SecurityAuditAction.WORKSPACE_GROUP_MEMBER_ADDED,
        workspaceId,
        resourceType: 'workspaceGroup',
        resourceId: groupId,
        metadata: { memberId: userId },
      },
      (transaction) =>
        this.repository.addGroupMember(
          groupId,
          workspaceId,
          userId,
          transaction,
        ),
    );
  }

  async removeGroupMember(
    workspaceId: string,
    groupId: string,
    userId: string,
    actorId: string,
  ) {
    await this.assertGroup(workspaceId, groupId, actorId);
    await this.securityAuditService.runWithAudit(
      {
        actorId,
        action: SecurityAuditAction.WORKSPACE_GROUP_MEMBER_REMOVED,
        workspaceId,
        resourceType: 'workspaceGroup',
        resourceId: groupId,
        metadata: { memberId: userId },
      },
      (transaction) =>
        this.repository.removeGroupMember(groupId, userId, transaction),
    );
  }

  async updateProjectMode(
    projectId: string,
    actorId: string,
    accessMode: ProjectAccessMode,
  ) {
    const project = await this.assertProject(projectId, actorId);
    return this.securityAuditService.runWithAudit(
      {
        actorId,
        action: SecurityAuditAction.PROJECT_ACCESS_MODE_CHANGED,
        workspaceId: project.workspaceId,
        resourceType: 'project',
        resourceId: project.id,
        metadata: { nextMode: accessMode },
      },
      (transaction) =>
        this.repository.updateProjectMode(project.id, accessMode, transaction),
    );
  }

  async addProjectMember(projectId: string, userId: string, actorId: string) {
    const project = await this.assertProject(projectId, actorId);
    const member = await this.workspacesService.findMember(
      project.workspaceId,
      userId,
    );
    if (!member) throw new NotFoundException('Workspace member not found');
    await this.securityAuditService.runWithAudit(
      {
        actorId,
        action: SecurityAuditAction.PROJECT_MEMBER_ACCESS_GRANTED,
        workspaceId: project.workspaceId,
        resourceType: 'project',
        resourceId: project.id,
        metadata: { memberId: userId },
      },
      (transaction) =>
        this.repository.addProjectMember(
          project.id,
          project.workspaceId,
          userId,
          transaction,
        ),
    );
  }

  async removeProjectMember(
    projectId: string,
    userId: string,
    actorId: string,
  ) {
    const project = await this.assertProject(projectId, actorId);
    await this.securityAuditService.runWithAudit(
      {
        actorId,
        action: SecurityAuditAction.PROJECT_MEMBER_ACCESS_REVOKED,
        workspaceId: project.workspaceId,
        resourceType: 'project',
        resourceId: project.id,
        metadata: { memberId: userId },
      },
      (transaction) =>
        this.repository.removeProjectMember(project.id, userId, transaction),
    );
  }

  async addProjectGroup(projectId: string, groupId: string, actorId: string) {
    const project = await this.assertProject(projectId, actorId);
    const group = await this.repository.findGroup(groupId);
    if (!group || group.workspaceId !== project.workspaceId) {
      throw new NotFoundException('Workspace group not found');
    }
    await this.securityAuditService.runWithAudit(
      {
        actorId,
        action: SecurityAuditAction.PROJECT_GROUP_ACCESS_GRANTED,
        workspaceId: project.workspaceId,
        resourceType: 'project',
        resourceId: project.id,
        metadata: { groupId },
      },
      (transaction) =>
        this.repository.addProjectGroup(project.id, groupId, transaction),
    );
  }

  async removeProjectGroup(
    projectId: string,
    groupId: string,
    actorId: string,
  ) {
    const project = await this.assertProject(projectId, actorId);
    await this.securityAuditService.runWithAudit(
      {
        actorId,
        action: SecurityAuditAction.PROJECT_GROUP_ACCESS_REVOKED,
        workspaceId: project.workspaceId,
        resourceType: 'project',
        resourceId: project.id,
        metadata: { groupId },
      },
      (transaction) =>
        this.repository.removeProjectGroup(project.id, groupId, transaction),
    );
  }

  private async assertGroup(
    workspaceId: string,
    groupId: string,
    actorId: string,
  ) {
    await this.workspacesService.assertAction(
      workspaceId,
      actorId,
      'manageGroups',
    );
    const group = await this.repository.findGroup(groupId);
    if (!group || group.workspaceId !== workspaceId) {
      throw new NotFoundException('Workspace group not found');
    }
    return group;
  }

  private async assertProject(projectId: string, actorId: string) {
    const project = await this.repository.findProject(projectId);
    if (!project) throw new NotFoundException('Project not found');
    await this.workspacesService.assertAction(
      project.workspaceId,
      actorId,
      'manageProjectAccess',
    );
    return project;
  }
}
