// Отвечает за роли workspace и UX-проверки доступных действий.

export type WorkspaceRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';

export const canCreateProject = (role?: WorkspaceRole) => role === 'OWNER' || role === 'ADMIN';

export const canCreateDiagram = (role?: WorkspaceRole) =>
  role === 'OWNER' || role === 'ADMIN' || role === 'MEMBER';

export const canManageInvitations = (role?: WorkspaceRole) => role === 'OWNER' || role === 'ADMIN';

export const canRenameWorkspace = (role?: WorkspaceRole) => role === 'OWNER' || role === 'ADMIN';

export const canDeleteWorkspace = (role?: WorkspaceRole) => role === 'OWNER';

export const invitationRoles: Array<Exclude<WorkspaceRole, 'OWNER'>> = ['ADMIN', 'MEMBER', 'VIEWER'];
