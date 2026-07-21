// Отвечает за типы workspace, project, diagram и invitations.

import type { WorkspaceRole } from '../../shared/types/roles';

export type Workspace = {
  id: string;
  name: string;
  role: WorkspaceRole;
  defaultProjectAccess: WorkspaceDefaultProjectAccess;
  createdAt?: string;
  updatedAt?: string;
};

export type Project = {
  id: string;
  workspaceId: string;
  type?: ProjectType;
  name: string;
  description?: string | null;
  accessMode: ProjectAccessMode;
  createdAt?: string;
  updatedAt?: string;
};

export type WorkspaceMember = {
  userId: string;
  email: string;
  name: string;
  role: WorkspaceRole;
  createdAt?: string;
};

export type DiagramSummary = {
  id: string;
  projectId: string;
  name: string;
  description?: string | null;
  previewImage?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type WorkspaceInvitation = {
  id: string;
  workspaceId: string;
  email: string;
  role: Exclude<WorkspaceRole, 'OWNER'>;
  status?: 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'CANCELLED';
  inviteToken?: string;
  createdAt?: string;
  expiresAt?: string;
};

export type CreateWorkspacePayload = {
  name: string;
};

export type CreateProjectPayload = {
  // Имя необязательно: без него backend присвоит имя по умолчанию вида "Unnamed N".
  name?: string;
  description?: string;
  type?: ProjectType;
};

export type CreateDiagramPayload = {
  name: string;
  description?: string;
};

export type CreateInvitationPayload = {
  email: string;
  role: Exclude<WorkspaceRole, 'OWNER'>;
};

export type AcceptInvitationResponse = {
  status: 'workspace_invitation_accepted';
  workspaceId: string;
  role: Exclude<WorkspaceRole, 'OWNER'>;
};

export type ProjectType =
  | 'DIAGRAM'
  | 'SYSTEM_MAP'
  | 'INFRASTRUCTURE'
  | 'ENTITY_DETAILS'
  | 'AI_ASSISTANT';

export type WorkspaceDefaultProjectAccess = 'ALL_MEMBERS' | 'EXPLICIT';
export type ProjectAccessMode = 'INHERIT' | 'ALL_MEMBERS' | 'RESTRICTED';

export type WorkspaceGroup = {
  id: string;
  name: string;
  memberIds: string[];
};

export type ProjectAccessOverviewItem = {
  id: string;
  name: string;
  accessMode: ProjectAccessMode;
  directMemberIds: string[];
  groupIds: string[];
};

export type WorkspaceAccessOverview = {
  defaultProjectAccess: WorkspaceDefaultProjectAccess;
  groups: WorkspaceGroup[];
  projects: ProjectAccessOverviewItem[];
};
