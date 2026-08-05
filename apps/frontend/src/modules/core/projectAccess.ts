// Вычисляет итоговую видимость проекта по workspace-default, override, direct и group grants.

import type {
  ProjectAccessOverviewItem,
  WorkspaceAccessOverview,
  WorkspaceDefaultProjectAccess,
  WorkspaceMember,
} from './types';

export const memberHasAutomaticProjectAccess = (member: WorkspaceMember) =>
  member.role === 'OWNER' || member.role === 'ADMIN';

export const projectIsWorkspaceWide = (
  project: ProjectAccessOverviewItem,
  workspaceDefault: WorkspaceDefaultProjectAccess,
) =>
  project.accessMode === 'ALL_MEMBERS' ||
  (project.accessMode === 'INHERIT' && workspaceDefault === 'ALL_MEMBERS');

export const memberHasExplicitProjectAccess = (
  project: ProjectAccessOverviewItem,
  member: WorkspaceMember,
  overview: WorkspaceAccessOverview,
) =>
  memberHasAutomaticProjectAccess(member) ||
  project.directMemberIds.includes(member.userId) ||
  overview.groups.some(
    (group) =>
      project.groupIds.includes(group.id) &&
      group.memberIds.includes(member.userId),
  );

export const memberCanOpenProject = (
  project: ProjectAccessOverviewItem,
  member: WorkspaceMember,
  overview: WorkspaceAccessOverview,
) =>
  projectIsWorkspaceWide(project, overview.defaultProjectAccess) ||
  memberHasExplicitProjectAccess(project, member, overview);

export const countEffectiveProjectMembers = (
  project: ProjectAccessOverviewItem,
  members: WorkspaceMember[],
  overview: WorkspaceAccessOverview,
) =>
  members.filter((member) => memberCanOpenProject(project, member, overview))
    .length;

export const countMembersWithoutExplicitProjectAccess = (
  project: ProjectAccessOverviewItem,
  members: WorkspaceMember[],
  overview: WorkspaceAccessOverview,
) =>
  members.filter(
    (member) =>
      !memberHasAutomaticProjectAccess(member) &&
      !memberHasExplicitProjectAccess(project, member, overview),
  ).length;
