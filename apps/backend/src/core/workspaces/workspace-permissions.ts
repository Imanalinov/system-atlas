// Единственный источник правды о правах: матрица «действие -> допустимые роли workspace».
// Новые endpoints обязаны ссылаться на именованное действие, а не перечислять роли на месте.
import { WorkspaceRole } from '../../../generated/prisma/enums';

const { OWNER, ADMIN, MEMBER, VIEWER } = WorkspaceRole;

export const WORKSPACE_ACTIONS = {
  // Core: workspace и участники.
  viewWorkspace: [OWNER, ADMIN, MEMBER, VIEWER],
  renameWorkspace: [OWNER, ADMIN],
  deleteWorkspace: [OWNER],
  manageMembers: [OWNER, ADMIN],
  manageInvitations: [OWNER, ADMIN],
  manageGroups: [OWNER, ADMIN],
  manageProjectAccess: [OWNER, ADMIN],
  // Core: проекты.
  createProject: [OWNER, ADMIN],
  updateProject: [OWNER, ADMIN],
  deleteProject: [OWNER, ADMIN],
  // Направление diagrams.
  editDiagrams: [OWNER, ADMIN, MEMBER],
  editBlockPresets: [OWNER, ADMIN, MEMBER],
} as const satisfies Record<string, readonly WorkspaceRole[]>;

export type WorkspaceAction = keyof typeof WORKSPACE_ACTIONS;

export const canPerform = (role: WorkspaceRole, action: WorkspaceAction) =>
  (WORKSPACE_ACTIONS[action] as readonly WorkspaceRole[]).includes(role);
