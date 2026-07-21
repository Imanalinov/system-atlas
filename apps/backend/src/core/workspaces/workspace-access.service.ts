// Управляет группами и project access, проверяя workspace scope и роль владельца/админа.

import { Injectable, NotFoundException } from '@nestjs/common';
import {
  ProjectAccessMode,
  WorkspaceDefaultProjectAccess,
} from '../../../generated/prisma/enums';
import { WorkspacesService } from './workspaces.service';
import { WorkspaceAccessRepository } from './workspace-access.repository';

@Injectable()
export class WorkspaceAccessService {
  constructor(
    private readonly repository: WorkspaceAccessRepository,
    private readonly workspacesService: WorkspacesService,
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
    return this.repository.updateDefault(workspaceId, value);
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
    const group = await this.repository.createGroup(workspaceId, name.trim());
    return { ...group, memberIds: [] };
  }

  async updateGroup(
    workspaceId: string,
    groupId: string,
    actorId: string,
    name: string,
  ) {
    await this.assertGroup(workspaceId, groupId, actorId);
    const group = await this.repository.updateGroup(groupId, name.trim());
    return { ...group, memberIds: [] };
  }

  async deleteGroup(workspaceId: string, groupId: string, actorId: string) {
    await this.assertGroup(workspaceId, groupId, actorId);
    await this.repository.deleteGroup(groupId);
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
    await this.repository.addGroupMember(groupId, workspaceId, userId);
  }

  async removeGroupMember(
    workspaceId: string,
    groupId: string,
    userId: string,
    actorId: string,
  ) {
    await this.assertGroup(workspaceId, groupId, actorId);
    await this.repository.removeGroupMember(groupId, userId);
  }

  async updateProjectMode(
    projectId: string,
    actorId: string,
    accessMode: ProjectAccessMode,
  ) {
    const project = await this.assertProject(projectId, actorId);
    return this.repository.updateProjectMode(project.id, accessMode);
  }

  async addProjectMember(
    projectId: string,
    userId: string,
    actorId: string,
  ) {
    const project = await this.assertProject(projectId, actorId);
    const member = await this.workspacesService.findMember(
      project.workspaceId,
      userId,
    );
    if (!member) throw new NotFoundException('Workspace member not found');
    await this.repository.addProjectMember(
      project.id,
      project.workspaceId,
      userId,
    );
  }

  async removeProjectMember(
    projectId: string,
    userId: string,
    actorId: string,
  ) {
    const project = await this.assertProject(projectId, actorId);
    await this.repository.removeProjectMember(project.id, userId);
  }

  async addProjectGroup(
    projectId: string,
    groupId: string,
    actorId: string,
  ) {
    const project = await this.assertProject(projectId, actorId);
    const group = await this.repository.findGroup(groupId);
    if (!group || group.workspaceId !== project.workspaceId) {
      throw new NotFoundException('Workspace group not found');
    }
    await this.repository.addProjectGroup(project.id, groupId);
  }

  async removeProjectGroup(
    projectId: string,
    groupId: string,
    actorId: string,
  ) {
    const project = await this.assertProject(projectId, actorId);
    await this.repository.removeProjectGroup(project.id, groupId);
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
