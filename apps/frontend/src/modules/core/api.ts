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
};
