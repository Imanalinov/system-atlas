// Централизует динамическую проверку project access и эквивалентный Prisma-фильтр.

import {
  ProjectAccessMode,
  WorkspaceDefaultProjectAccess,
  WorkspaceRole,
} from '../../../generated/prisma/enums';
import { Prisma } from '../../../generated/prisma/client';

type ProjectAccessContext = {
  role: WorkspaceRole;
  workspaceDefault: WorkspaceDefaultProjectAccess;
  projectMode: ProjectAccessMode;
  hasDirectGrant: boolean;
  hasGroupGrant: boolean;
};

export const canAccessProject = (context: ProjectAccessContext) => {
  if (
    context.role === WorkspaceRole.OWNER ||
    context.role === WorkspaceRole.ADMIN
  ) {
    return true;
  }
  if (context.projectMode === ProjectAccessMode.ALL_MEMBERS) return true;
  if (context.hasDirectGrant || context.hasGroupGrant) return true;
  return (
    context.projectMode === ProjectAccessMode.INHERIT &&
    context.workspaceDefault ===
      WorkspaceDefaultProjectAccess.ALL_MEMBERS
  );
};

export const projectAccessWhere = (
  userId: string,
): Prisma.ProjectWhereInput => ({
  workspace: { members: { some: { userId } } },
  OR: [
    {
      workspace: {
        members: {
          some: {
            userId,
            role: { in: [WorkspaceRole.OWNER, WorkspaceRole.ADMIN] },
          },
        },
      },
    },
    { accessMode: ProjectAccessMode.ALL_MEMBERS },
    {
      accessMode: ProjectAccessMode.INHERIT,
      workspace: {
        defaultProjectAccess:
          WorkspaceDefaultProjectAccess.ALL_MEMBERS,
      },
    },
    { memberAccesses: { some: { userId } } },
    {
      groupAccesses: {
        some: { group: { members: { some: { userId } } } },
      },
    },
  ],
});
