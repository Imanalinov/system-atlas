// Отвечает за REST-запросы workspace/project/diagram collaboration flow.

import { apiRequest } from '../../shared/api/http';
import type { WorkspaceRole } from '../../shared/types/roles';
import type {
  AcceptInvitationResponse,
  CreateDiagramPayload,
  CreateInvitationPayload,
  CreateProjectPayload,
  CreateWorkspacePayload,
  DiagramSummary,
  Project,
  Workspace,
  WorkspaceInvitation,
  WorkspaceMember,
  WorkspaceAccessOverview,
  WorkspaceDefaultProjectAccess,
  WorkspaceGroup,
  ProjectAccessMode,
} from './types';

export const mainApi = {
  createWorkspace: (payload: CreateWorkspacePayload) =>
    apiRequest<Workspace>('/workspaces', {
      method: 'POST',
      body: payload,
    }),

  getWorkspaces: () => apiRequest<Workspace[]>('/workspaces'),

  getWorkspace: (workspaceId: string) => apiRequest<Workspace>(`/workspaces/${workspaceId}`),

  renameWorkspace: (workspaceId: string, name: string) =>
    apiRequest<Workspace>(`/workspaces/${workspaceId}`, {
      method: 'PATCH',
      body: { name },
    }),

  deleteWorkspace: (workspaceId: string) =>
    apiRequest<void>(`/workspaces/${workspaceId}`, { method: 'DELETE' }),

  createProject: (workspaceId: string, payload: CreateProjectPayload) =>
    apiRequest<Project>(`/workspaces/${workspaceId}/projects`, {
      method: 'POST',
      body: payload,
    }),

  getProjects: (workspaceId: string) => apiRequest<Project[]>(`/workspaces/${workspaceId}/projects`),

  getProject: (projectId: string) => apiRequest<Project>(`/projects/${projectId}`),

  updateProject: (
    projectId: string,
    payload: { name?: string; description?: string },
  ) =>
    apiRequest<Project>(`/projects/${projectId}`, {
      method: 'PATCH',
      body: payload,
    }),

  deleteProject: (projectId: string) =>
    apiRequest<void>(`/projects/${projectId}`, { method: 'DELETE' }),

  getMembers: (workspaceId: string) =>
    apiRequest<WorkspaceMember[]>(`/workspaces/${workspaceId}/members`),

  updateMemberRole: (
    workspaceId: string,
    userId: string,
    role: Exclude<WorkspaceRole, 'OWNER'>,
  ) =>
    apiRequest<void>(`/workspaces/${workspaceId}/members/${userId}`, {
      method: 'PATCH',
      body: { role },
    }),

  removeMember: (workspaceId: string, userId: string) =>
    apiRequest<void>(`/workspaces/${workspaceId}/members/${userId}`, {
      method: 'DELETE',
    }),

  createDiagram: (projectId: string, payload: CreateDiagramPayload) =>
    apiRequest<DiagramSummary>(`/projects/${projectId}/diagrams`, {
      method: 'POST',
      body: payload,
    }),

  getDiagrams: (projectId: string) => apiRequest<DiagramSummary[]>(`/projects/${projectId}/diagrams`),

  getDiagram: (diagramId: string) => apiRequest<DiagramSummary>(`/diagrams/${diagramId}`),

  renameDiagram: (diagramId: string, name: string) =>
    apiRequest<DiagramSummary>(`/diagrams/${diagramId}`, {
      method: 'PATCH',
      body: { name },
    }),

  deleteDiagram: (diagramId: string) =>
    apiRequest<void>(`/diagrams/${diagramId}`, { method: 'DELETE' }),

  createInvitation: (workspaceId: string, payload: CreateInvitationPayload) =>
    apiRequest<WorkspaceInvitation>(`/workspaces/${workspaceId}/invitations`, {
      method: 'POST',
      body: payload,
    }),

  getInvitations: (workspaceId: string) =>
    apiRequest<WorkspaceInvitation[]>(`/workspaces/${workspaceId}/invitations`),

  revokeInvitation: (workspaceId: string, invitationId: string) =>
    apiRequest<void>(`/workspaces/${workspaceId}/invitations/${invitationId}`, {
      method: 'DELETE',
    }),

  acceptInvitation: (token: string) =>
    apiRequest<AcceptInvitationResponse>('/workspace-invitations/accept', {
      method: 'POST',
      body: { token },
    }),

  getAccessOverview: (workspaceId: string) =>
    apiRequest<WorkspaceAccessOverview>(
      `/workspaces/${workspaceId}/access-overview`,
    ),

  updateDefaultProjectAccess: (
    workspaceId: string,
    defaultProjectAccess: WorkspaceDefaultProjectAccess,
  ) =>
    apiRequest<Workspace>(`/workspaces/${workspaceId}/project-access-default`, {
      method: 'PATCH',
      body: { defaultProjectAccess },
    }),

  createGroup: (workspaceId: string, name: string) =>
    apiRequest<WorkspaceGroup>(`/workspaces/${workspaceId}/groups`, {
      method: 'POST',
      body: { name },
    }),

  renameGroup: (workspaceId: string, groupId: string, name: string) =>
    apiRequest<WorkspaceGroup>(
      `/workspaces/${workspaceId}/groups/${groupId}`,
      { method: 'PATCH', body: { name } },
    ),

  deleteGroup: (workspaceId: string, groupId: string) =>
    apiRequest<void>(`/workspaces/${workspaceId}/groups/${groupId}`, {
      method: 'DELETE',
    }),

  addGroupMember: (workspaceId: string, groupId: string, userId: string) =>
    apiRequest<void>(
      `/workspaces/${workspaceId}/groups/${groupId}/members/${userId}`,
      { method: 'PUT' },
    ),

  removeGroupMember: (
    workspaceId: string,
    groupId: string,
    userId: string,
  ) =>
    apiRequest<void>(
      `/workspaces/${workspaceId}/groups/${groupId}/members/${userId}`,
      { method: 'DELETE' },
    ),

  updateProjectAccessMode: (projectId: string, accessMode: ProjectAccessMode) =>
    apiRequest<Project>(`/projects/${projectId}/access`, {
      method: 'PATCH',
      body: { accessMode },
    }),

  addProjectMemberAccess: (projectId: string, userId: string) =>
    apiRequest<void>(`/projects/${projectId}/access/members/${userId}`, {
      method: 'PUT',
    }),

  removeProjectMemberAccess: (projectId: string, userId: string) =>
    apiRequest<void>(`/projects/${projectId}/access/members/${userId}`, {
      method: 'DELETE',
    }),

  addProjectGroupAccess: (projectId: string, groupId: string) =>
    apiRequest<void>(`/projects/${projectId}/access/groups/${groupId}`, {
      method: 'PUT',
    }),

  removeProjectGroupAccess: (projectId: string, groupId: string) =>
    apiRequest<void>(`/projects/${projectId}/access/groups/${groupId}`, {
      method: 'DELETE',
    }),
};
