// Хранит workspace groups, project access overrides и агрегат для settings UI.

import { Injectable } from '@nestjs/common';
import {
  ProjectAccessMode,
  WorkspaceDefaultProjectAccess,
} from '../../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class WorkspaceAccessRepository {
  constructor(private readonly prisma: PrismaService) {}

  updateDefault(
    workspaceId: string,
    defaultProjectAccess: WorkspaceDefaultProjectAccess,
  ) {
    return this.prisma.workspace.update({
      where: { id: workspaceId },
      data: { defaultProjectAccess },
    });
  }

  createGroup(workspaceId: string, name: string) {
    return this.prisma.workspaceGroup.create({
      data: { workspaceId, name },
    });
  }

  findGroup(groupId: string) {
    return this.prisma.workspaceGroup.findUnique({ where: { id: groupId } });
  }

  updateGroup(groupId: string, name: string) {
    return this.prisma.workspaceGroup.update({
      where: { id: groupId },
      data: { name },
    });
  }

  deleteGroup(groupId: string) {
    return this.prisma.workspaceGroup.delete({ where: { id: groupId } });
  }

  addGroupMember(
    groupId: string,
    workspaceId: string,
    userId: string,
  ) {
    return this.prisma.workspaceGroupMember.upsert({
      where: { groupId_userId: { groupId, userId } },
      create: { groupId, workspaceId, userId },
      update: {},
    });
  }

  removeGroupMember(groupId: string, userId: string) {
    return this.prisma.workspaceGroupMember.deleteMany({
      where: { groupId, userId },
    });
  }

  findProject(projectId: string) {
    return this.prisma.project.findUnique({ where: { id: projectId } });
  }

  updateProjectMode(projectId: string, accessMode: ProjectAccessMode) {
    return this.prisma.project.update({
      where: { id: projectId },
      data: { accessMode },
    });
  }

  addProjectMember(
    projectId: string,
    workspaceId: string,
    userId: string,
  ) {
    return this.prisma.projectMemberAccess.upsert({
      where: { projectId_userId: { projectId, userId } },
      create: { projectId, workspaceId, userId },
      update: {},
    });
  }

  removeProjectMember(projectId: string, userId: string) {
    return this.prisma.projectMemberAccess.deleteMany({
      where: { projectId, userId },
    });
  }

  addProjectGroup(projectId: string, groupId: string) {
    return this.prisma.projectGroupAccess.upsert({
      where: { projectId_groupId: { projectId, groupId } },
      create: { projectId, groupId },
      update: {},
    });
  }

  removeProjectGroup(projectId: string, groupId: string) {
    return this.prisma.projectGroupAccess.deleteMany({
      where: { projectId, groupId },
    });
  }

  findOverview(workspaceId: string) {
    return this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: {
        defaultProjectAccess: true,
        groups: {
          orderBy: { name: 'asc' },
          select: {
            id: true,
            name: true,
            members: { select: { userId: true } },
          },
        },
        projects: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            name: true,
            accessMode: true,
            memberAccesses: { select: { userId: true } },
            groupAccesses: { select: { groupId: true } },
          },
        },
      },
    });
  }
}
