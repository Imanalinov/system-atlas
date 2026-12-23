// Хранит workspace groups, project access overrides и агрегат для settings UI.

import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import {
  ProjectAccessMode,
  WorkspaceDefaultProjectAccess,
} from '../../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';

type DatabaseClient = PrismaService | Prisma.TransactionClient;

@Injectable()
export class WorkspaceAccessRepository {
  constructor(private readonly prisma: PrismaService) {}

  updateDefault(
    workspaceId: string,
    defaultProjectAccess: WorkspaceDefaultProjectAccess,
    database: DatabaseClient = this.prisma,
  ) {
    return database.workspace.update({
      where: { id: workspaceId },
      data: { defaultProjectAccess },
    });
  }

  createGroup(
    workspaceId: string,
    name: string,
    database: DatabaseClient = this.prisma,
  ) {
    return database.workspaceGroup.create({
      data: { workspaceId, name },
    });
  }

  findGroup(groupId: string) {
    return this.prisma.workspaceGroup.findUnique({ where: { id: groupId } });
  }

  updateGroup(
    groupId: string,
    name: string,
    database: DatabaseClient = this.prisma,
  ) {
    return database.workspaceGroup.update({
      where: { id: groupId },
      data: { name },
      include: { members: { select: { userId: true } } },
    });
  }

  deleteGroup(groupId: string, database: DatabaseClient = this.prisma) {
    return database.workspaceGroup.delete({ where: { id: groupId } });
  }

  addGroupMember(
    groupId: string,
    workspaceId: string,
    userId: string,
    database: DatabaseClient = this.prisma,
  ) {
    return database.workspaceGroupMember.upsert({
      where: { groupId_userId: { groupId, userId } },
      create: { groupId, workspaceId, userId },
      update: {},
    });
  }

  removeGroupMember(
    groupId: string,
    userId: string,
    database: DatabaseClient = this.prisma,
  ) {
    return database.workspaceGroupMember.deleteMany({
      where: { groupId, userId },
    });
  }

  findProject(projectId: string) {
    return this.prisma.project.findUnique({ where: { id: projectId } });
  }

  updateProjectMode(
    projectId: string,
    accessMode: ProjectAccessMode,
    database: DatabaseClient = this.prisma,
  ) {
    return database.project.update({
      where: { id: projectId },
      data: { accessMode },
    });
  }

  addProjectMember(
    projectId: string,
    workspaceId: string,
    userId: string,
    database: DatabaseClient = this.prisma,
  ) {
    return database.projectMemberAccess.upsert({
      where: { projectId_userId: { projectId, userId } },
      create: { projectId, workspaceId, userId },
      update: {},
    });
  }

  removeProjectMember(
    projectId: string,
    userId: string,
    database: DatabaseClient = this.prisma,
  ) {
    return database.projectMemberAccess.deleteMany({
      where: { projectId, userId },
    });
  }

  addProjectGroup(
    projectId: string,
    groupId: string,
    database: DatabaseClient = this.prisma,
  ) {
    return database.projectGroupAccess.upsert({
      where: { projectId_groupId: { projectId, groupId } },
      create: { projectId, groupId },
      update: {},
    });
  }

  removeProjectGroup(
    projectId: string,
    groupId: string,
    database: DatabaseClient = this.prisma,
  ) {
    return database.projectGroupAccess.deleteMany({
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
